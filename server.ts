import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI } from '@google/genai';
import {
  createSignedDestroyParams,
  createSignedUploadParams,
  extractCloudinaryAsset,
  getMissingCloudinaryEnvKeys,
  parseResourceType,
  readCloudinaryEnv,
} from './server/cloudinarySign.ts';
import {
  createPublicPortalCache,
  fetchPublicPortalFromFirestoreRest,
} from './server/publicPortalCache.ts';

import {
  AttemptCooldownTracker,
  buildModelAttempts,
  buildSchoolSystemInstruction,
  buildVerifiedSchoolFallback,
  classifyQueryBudget,
  collectCandidateGeminiKeys,
  formatPortalContextSummary,
  isQuotaOrRateLimitError,
  sanitizeMessages,
  shouldUseWebSearch,
  splitTextIntoStreamChunks,
} from './server/aiChatHelper.ts';
import type { PublicPortalPayload } from './server/publicPortalCache.ts';

const SERVER_BACKUP_GEMINI_KEYS: string[] = [];

const cooldownTracker = new AttemptCooldownTracker();
const aiClientsByKey = new Map<string, GoogleGenAI>();
function getAiClient(apiKey: string): GoogleGenAI {
  let client = aiClientsByKey.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 25000,
      },
    });
    aiClientsByKey.set(apiKey, client);
  }
  return client;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as {
  projectId?: string;
  firestoreDatabaseId?: string;
};

const BOOTSTRAPPED_ADMIN_EMAILS = [
  'hellovibecoding@gmail.com',
  'manjunathanr123456@gmail.com',
];
const PORT = Number(process.env.PORT) || 3000;

// Initialize Firebase Admin strictly with projectId (no IAM required for verifyIdToken)
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const portalCache = createPublicPortalCache({
  ttlMs: 60_000, // 1 min fresh cache (20,000+ users trigger only 1 Firestore batch/min)
  staleTtlMs: 15 * 60_000, // Serve stale cache up to 15 min if Firestore hiccups
  fetcher: () =>
    fetchPublicPortalFromFirestoreRest(
      firebaseConfig.projectId ?? '',
      firebaseConfig.firestoreDatabaseId ?? '(default)'
    ),
});

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Keep Google OAuth popup sign-in working across browsers
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

app.use(express.json({ limit: '16kb' }));

// Bounded sliding-window rate limiter to protect signing and invalidation routes
const RATE_WINDOW_MS = 60_000;
const SIGN_MAX_PER_WINDOW = 60;
const INVALIDATE_MAX_PER_WINDOW = 30;
const MAX_RATE_KEYS = 5_000;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(key: string, maxPerWindow: number): boolean {
  const now = Date.now();
  if (rateBuckets.size > MAX_RATE_KEYS) {
    for (const [k, list] of rateBuckets.entries()) {
      const kept = list.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (kept.length === 0) {
        rateBuckets.delete(k);
      } else {
        rateBuckets.set(k, kept);
      }
    }
    // Hard safety cap if still flooded with distinct keys
    if (rateBuckets.size > MAX_RATE_KEYS) {
      rateBuckets.clear();
    }
  }
  const prev = rateBuckets.get(key) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= maxPerWindow) {
    rateBuckets.set(key, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return false;
}

async function verifyAdminRequest(
  req: Request,
  res: Response
): Promise<{ uid: string; email: string } | null> {
  const authHeader = req.headers.authorization ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Connect Google Admin first.' });
    return null;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return null;
  }

  let decoded: { uid: string; email?: string; email_verified?: boolean };
  try {
    decoded = await adminAuth.verifyIdToken(idToken);
  } catch {
    res.status(401).json({ error: 'Invalid or expired sign-in session. Please sign in again.' });
    return null;
  }

  const email = (decoded.email ?? '').toLowerCase();
  if (decoded.email_verified !== true || !BOOTSTRAPPED_ADMIN_EMAILS.includes(email)) {
    res.status(403).json({
      error: 'Only the authorized school administrator can perform this action.',
    });
    return null;
  }

  return { uid: decoded.uid, email };
}

// Lightweight readiness check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Public non-sensitive status check (never exposes cloud name, API key, or secret)
app.get('/api/cloudinary/status', (_req, res) => {
  const missingKeys = getMissingCloudinaryEnvKeys(process.env);
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    configured: missingKeys.length === 0,
    ...(missingKeys.length > 0 ? { missingKeys } : {}),
  });
});

let cachedPortalSnapshotVersion = -1;
let cachedPortalJson = '';
let cachedPortalEtag = '';

// High-concurrency CDN-cacheable public portal snapshot (protects Firestore quota for 20,000+ visitors)
app.get('/api/public-portal', async (req, res) => {
  try {
    const result = await portalCache.get();
    if (result.version !== cachedPortalSnapshotVersion || !cachedPortalJson) {
      cachedPortalJson = JSON.stringify(result.value);
      cachedPortalEtag = `"${crypto.createHash('sha1').update(cachedPortalJson).digest('hex').slice(0, 16)}"`;
      cachedPortalSnapshotVersion = result.version;
    }

    res.setHeader(
      'Cache-Control',
      'public, max-age=60, s-maxage=120, stale-while-revalidate=600'
    );
    res.setHeader('ETag', cachedPortalEtag);

    if (req.headers['if-none-match'] === cachedPortalEtag) {
      res.status(304).end();
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).send(cachedPortalJson);
  } catch {
    res.status(503).json({
      error: 'School portal data is temporarily busy. Please try again in a moment.',
    });
  }
});

// Authenticated cache invalidation triggered after admin writes so live visitors see updates promptly
app.post('/api/public-portal/invalidate', async (req, res) => {
  const admin = await verifyAdminRequest(req, res);
  if (!admin) return;
  if (isRateLimited(`inv:${admin.uid}`, INVALIDATE_MAX_PER_WINDOW)) {
    res.status(429).json({ error: 'Too many refresh requests. Please wait a moment.' });
    return;
  }
  portalCache.invalidate();
  cachedPortalSnapshotVersion = -1;
  cachedPortalJson = '';
  cachedPortalEtag = '';
  res.json({ invalidated: true });
});

// Higher per-IP burst cap so shared school Wi-Fi / mobile NAT users are not falsely blocked
const CHAT_MAX_PER_WINDOW = 20;

// AI Chat Assistant endpoint for Government High School Ranjolkheni with SSE Streaming & Search Grounding
app.post('/api/ai/chat', async (req, res) => {
  let clientDisconnected = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
    }
  });

  try {
    const clientIp = req.ip || 'anonymous';
    if (isRateLimited(`chat:${clientIp}`, CHAT_MAX_PER_WINDOW)) {
      res.status(429).json({
        error: 'Too many messages sent in a short time. Please wait a minute and try again.',
      });
      return;
    }

    const messages = sanitizeMessages(req.body?.messages);
    if (messages.length === 0) {
      res.status(400).json({ error: 'Please enter a valid message.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Content-Encoding', 'identity');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeSse = (payload: unknown) => {
      if (clientDisconnected || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
      (res as Response & { flush?: () => void }).flush?.();
    };

    let portalData: PublicPortalPayload | null = portalCache.peek();
    if (!portalData) {
      // Wait up to 1500ms on cold start so the very first question has full teacher & school records
      try {
        const portalResult = await Promise.race([
          portalCache.get(),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
        ]);
        portalData = portalResult ? portalResult.value : null;
      } catch {
        portalData = null;
      }
    } else {
      // Keep cache warm in background without blocking the first AI token
      void portalCache.get().catch(() => undefined);
    }

    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const useWebSearch = shouldUseWebSearch(lastUserMessage);
    const budgetTier = classifyQueryBudget(lastUserMessage);
    const portalSummary = formatPortalContextSummary(portalData);
    const systemInstruction = buildSchoolSystemInstruction(portalSummary, budgetTier, useWebSearch);

    const conversationText = messages
      .map((m) => `${m.role === 'user' ? 'Visitor' : 'Assistant'}: ${m.content}`)
      .join('\n');

    if (useWebSearch && !res.writableEnded && !clientDisconnected) {
      writeSse({ searching: true, status: 'Searching official education & web sources...' });
    }

    const candidateKeys = collectCandidateGeminiKeys(process.env, SERVER_BACKUP_GEMINI_KEYS);
    const attempts = buildModelAttempts(candidateKeys, useWebSearch, cooldownTracker);

    let streamedAnyText = false;
    let sawQuotaError = false;
    const sources: Array<{ url: string; title?: string }> = [];

    for (const attempt of attempts) {
      if (clientDisconnected || res.writableEnded) break;
      try {
        const attemptStart = Date.now();
        let recordedLatency = false;
        const client = getAiClient(attempt.apiKey);
        const stream = await client.interactions.create(
          {
            model: attempt.model,
            input: `${conversationText}\nAssistant:`,
            system_instruction: systemInstruction,
            ...(attempt.withSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
            ...(attempt.model === 'gemini-helium'
              ? { generation_config: { thinking_level: 'minimal' as const } }
              : {}),
            stream: true,
            store: false,
          },
          { retries: { strategy: 'none' } } as unknown as Record<string, unknown>
        );

        for await (const event of stream) {
          if (clientDisconnected || res.writableEnded) break;
          if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
            if (!recordedLatency) {
              recordedLatency = true;
              cooldownTracker.recordSuccess(attempt, Date.now() - attemptStart);
            }
            streamedAnyText = true;
            writeSse({ text: event.delta.text });
          }
          if (event.event_type === 'interaction.completed' && event.interaction?.steps) {
            for (const step of event.interaction.steps) {
              if (step.type === 'model_output') {
                for (const block of step.content ?? []) {
                  if (block.type === 'text') {
                    for (const ann of block.annotations ?? []) {
                      if (ann.type === 'url_citation' && ann.url) {
                        sources.push({ url: ann.url, title: ann.title });
                      }
                    }
                  }
                }
              }
            }
          }
        }

        if (streamedAnyText || clientDisconnected) {
          break;
        }
      } catch (attemptErr) {
        cooldownTracker.markFailure(attempt, attemptErr);
        if (isQuotaOrRateLimitError(attemptErr)) {
          sawQuotaError = true;
        }
        const msg = attemptErr instanceof Error ? attemptErr.message : String(attemptErr ?? '');
        console.warn(`AI attempt failed (${attempt.model}, search=${attempt.withSearch}):`, msg);

        // If chunks were already streamed to client and stream broke mid-way, abort cleanly with error
        if (streamedAnyText) {
          if (!res.writableEnded) {
            res.write(`data: ${JSON.stringify({ error: 'Response stream was interrupted. Please try again.' })}\n\n`);
            res.end();
          }
          return;
        }
      }
    }

    if (!streamedAnyText && !clientDisconnected && !res.writableEnded) {
      const fallbackReply = buildVerifiedSchoolFallback(lastUserMessage, portalData, sawQuotaError);
      const chunks = splitTextIntoStreamChunks(fallbackReply, 2);
      for (const chunk of chunks) {
        if (clientDisconnected || res.writableEnded) break;
        writeSse({ text: chunk });
        await new Promise((resolve) => setTimeout(resolve, 16));
      }
    }

    if (sources.length > 0 && !res.writableEnded && !clientDisconnected) {
      writeSse({ sources });
    }

    if (!res.writableEnded) {
      res.write(`data: [DONE]\n\n`);
      res.end();
    }
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : String(err ?? '');
    console.error('AI Chat Stream Error:', errMessage);
    if (!res.writableEnded) {
      res.write(
        `data: ${JSON.stringify({ error: 'AI assistant is temporarily busy. Please try again in a moment.' })}\n\n`
      );
      res.end();
    }
  }
});

// Authenticated server-side upload signing endpoint (API secret never leaves the server)
app.post('/api/cloudinary/sign', async (req, res) => {
  const admin = await verifyAdminRequest(req, res);
  if (!admin) return;

  if (isRateLimited(`sign:${admin.uid}`, SIGN_MAX_PER_WINDOW)) {
    res.status(429).json({ error: 'Too many upload requests. Please wait a minute.' });
    return;
  }

  const cloudinaryEnv = readCloudinaryEnv(process.env);
  if (!cloudinaryEnv) {
    res.status(503).json({
      error:
        'Server Cloudinary secrets are not set yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in AI Studio Settings → Secrets.',
    });
    return;
  }

  const resourceType = parseResourceType(req.body?.resourceType);
  if (!resourceType) {
    res.status(400).json({ error: 'Invalid resourceType. Expected "image" or "video".' });
    return;
  }

  const signed = createSignedUploadParams(
    cloudinaryEnv,
    resourceType,
    req.body?.folder
  );

  res.setHeader('Cache-Control', 'no-store');
  res.json(signed);
});

const DELETE_MAX_PER_WINDOW = 30;
const MAX_DELETE_URLS_PER_REQUEST = 30;

// Authenticated server-side Cloudinary deletion (strictly scoped to this school's ghs_school/ assets)
app.post('/api/cloudinary/delete', async (req, res) => {
  const admin = await verifyAdminRequest(req, res);
  if (!admin) return;

  if (isRateLimited(`del:${admin.uid}`, DELETE_MAX_PER_WINDOW)) {
    res.status(429).json({ error: 'Too many delete requests. Please wait a minute.' });
    return;
  }

  const cloudinaryEnv = readCloudinaryEnv(process.env);
  if (!cloudinaryEnv) {
    res.status(503).json({ error: 'Server Cloudinary credentials are not configured.' });
    return;
  }

  const rawUrls = req.body?.urls;
  if (!Array.isArray(rawUrls) || rawUrls.length === 0) {
    res.status(400).json({ error: 'Expected a non-empty "urls" array.' });
    return;
  }
  if (rawUrls.length > MAX_DELETE_URLS_PER_REQUEST) {
    res.status(400).json({ error: `Maximum ${MAX_DELETE_URLS_PER_REQUEST} URLs per delete request.` });
    return;
  }

  const assetMap = new Map<string, { resourceType: 'image' | 'video'; publicId: string }>();
  let skipped = 0;

  for (const url of rawUrls) {
    const asset = extractCloudinaryAsset(url, cloudinaryEnv.cloudName);
    if (!asset) {
      skipped += 1;
      continue;
    }
    assetMap.set(`${asset.resourceType}:${asset.publicId}`, asset);
  }

  let deleted = 0;
  let failed = 0;

  await Promise.all(
    Array.from(assetMap.values()).map(async (asset) => {
      const signed = createSignedDestroyParams(
        cloudinaryEnv,
        asset.publicId,
        asset.resourceType
      );
      const body = new URLSearchParams({
        invalidate: signed.invalidate ? 'true' : 'false',
        public_id: signed.publicId,
        timestamp: String(signed.timestamp),
        api_key: signed.apiKey,
        signature: signed.signature,
      });
      try {
        const resp = await fetch(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/${signed.resourceType}/destroy`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
            signal: AbortSignal.timeout(8_000),
          }
        );
        if (!resp.ok) {
          failed += 1;
          return;
        }
        const json = (await resp.json().catch(() => ({}))) as { result?: string };
        if (json.result === 'ok' || json.result === 'not found') {
          deleted += 1;
        } else {
          failed += 1;
        }
      } catch {
        failed += 1;
      }
    })
  );

  res.setHeader('Cache-Control', 'no-store');
  res.json({ deleted, failed, skipped });
});

// Clean JSON error handler (never leaks stack traces or malformed body HTML)
app.use((err: Error & { status?: number; type?: string }, req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api/')) {
    if (err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 500).json({
      error: 'Unexpected server error. Please try again.',
    });
    return;
  }
  next(err);
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '1y',
        immutable: true,
        index: false,
      })
    );
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
    // Pre-warm Firestore portal cache in background for instant first load & AI chat
    void portalCache.get().catch(() => undefined);
  });

  // Prevent 502 connection resets behind Cloud Run / reverse proxies during traffic spikes
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  const gracefulShutdown = (signal: string) => {
    console.info(`Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught server exception:', err);
});

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
