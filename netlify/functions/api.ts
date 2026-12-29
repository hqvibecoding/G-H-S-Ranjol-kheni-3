import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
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
} from '../../server/aiChatHelper.ts';
import {
  createSignedDestroyParams,
  createSignedUploadParams,
  extractCloudinaryAsset,
  getMissingCloudinaryEnvKeys,
  parseResourceType,
  readCloudinaryEnv,
} from '../../server/cloudinarySign.ts';
import { verifyFirebaseIdToken } from '../../server/firebaseJwtVerify.ts';
import {
  createPublicPortalCache,
  fetchPublicPortalFromFirestoreRest,
  type PublicPortalPayload,
} from '../../server/publicPortalCache.ts';

function readFirebaseConfig(): { projectId: string; firestoreDatabaseId: string } {
  const fallback = {
    projectId: 'fresh-vim-zv85f',
    firestoreDatabaseId: 'ghs-school-db-v2',
  };
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      return {
        projectId: parsed.projectId || fallback.projectId,
        firestoreDatabaseId: parsed.firestoreDatabaseId || fallback.firestoreDatabaseId,
      };
    }
  } catch {
    // Use fallback config
  }
  return fallback;
}

const firebaseConfig = readFirebaseConfig();
const BOOTSTRAPPED_ADMIN_EMAILS = [
  'hellovibecoding@gmail.com',
  'manjunathanr123456@gmail.com',
];

const SERVER_BACKUP_GEMINI_KEYS: string[] = [];
const cooldownTracker = new AttemptCooldownTracker();

const KNOWN_ENV_KEYS = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
  'GEMINI_API_KEY',
  'GEMINI_API_KEYS',
  'GEMINI_BACKUP_API_KEY',
] as const;

function getRuntimeEnv(): Record<string, string | undefined> {
  const base: Record<string, string | undefined> = { ...process.env };
  const netlifyEnv = (
    globalThis as {
      Netlify?: {
        env?: {
          toObject?: () => Record<string, string>;
          get?: (key: string) => string | undefined;
        };
      };
    }
  ).Netlify?.env;

  if (netlifyEnv) {
    if (typeof netlifyEnv.toObject === 'function') {
      try {
        const entries = netlifyEnv.toObject();
        for (const [k, v] of Object.entries(entries)) {
          if ((!base[k] || !base[k]?.trim()) && typeof v === 'string' && v.trim()) {
            base[k] = v;
          }
        }
      } catch {
        // Ignore unavailable Netlify.env.toObject()
      }
    }
    if (typeof netlifyEnv.get === 'function') {
      for (const k of KNOWN_ENV_KEYS) {
        if (!base[k] || !base[k]?.trim()) {
          try {
            const val = netlifyEnv.get(k);
            if (typeof val === 'string' && val.trim()) {
              base[k] = val;
            }
          } catch {
            // Ignore unavailable Netlify.env.get()
          }
        }
      }
    }
  }
  return base;
}

const portalCache = createPublicPortalCache({
  ttlMs: 60_000,
  staleTtlMs: 15 * 60_000,
  fetcher: () =>
    fetchPublicPortalFromFirestoreRest(
      firebaseConfig.projectId,
      firebaseConfig.firestoreDatabaseId
    ),
});

let cachedSnapshotVersion = -1;
let cachedSnapshotJson = '';
let cachedSnapshotEtag = '';

const RATE_WINDOW_MS = 60_000;
const CHAT_MAX_PER_WINDOW = 20;
const MAX_RATE_KEYS = 2_500;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(key: string, maxPerWindow: number): boolean {
  const now = Date.now();
  if (rateBuckets.size > MAX_RATE_KEYS) {
    for (const [k, list] of rateBuckets.entries()) {
      const kept = list.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (kept.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, kept);
    }
    if (rateBuckets.size > MAX_RATE_KEYS) rateBuckets.clear();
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

function jsonResponse(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

async function verifyAdminFromRequest(
  req: Request
): Promise<{ uid: string; email: string } | { errorResponse: Response }> {
  const authHeader = req.headers.get('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return {
      errorResponse: jsonResponse(
        { error: 'Authentication required. Connect Google Admin first.' },
        401
      ),
    };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    return { errorResponse: jsonResponse({ error: 'Missing authentication token.' }, 401) };
  }
  try {
    const decoded = await verifyFirebaseIdToken(idToken, firebaseConfig.projectId);
    const email = (decoded.email ?? '').toLowerCase();
    if (decoded.email_verified !== true || !BOOTSTRAPPED_ADMIN_EMAILS.includes(email)) {
      return {
        errorResponse: jsonResponse(
          { error: 'Only the authorized school administrator can perform this action.' },
          403
        ),
      };
    }
    return { uid: decoded.uid, email };
  } catch {
    return {
      errorResponse: jsonResponse(
        { error: 'Invalid or expired sign-in session. Please sign in again.' },
        401
      ),
    };
  }
}

function normalizeApiPath(rawUrl: string): string {
  const pathname = new URL(rawUrl).pathname;
  if (pathname.startsWith('/.netlify/functions/api')) {
    const rest = pathname.slice('/.netlify/functions/api'.length);
    return `/api${rest.startsWith('/') ? rest : `/${rest}`}`.replace(/\/+$/, '') || '/api';
  }
  return pathname.replace(/\/+$/, '') || '/';
}

export default async function handler(req: Request): Promise<Response> {
  try {
    const apiPath = normalizeApiPath(req.url);
    const method = req.method.toUpperCase();

    if (method === 'GET' && apiPath === '/api/health') {
      return jsonResponse({ ok: true, runtime: 'netlify-functions-v2' });
    }

    if (method === 'GET' && apiPath === '/api/cloudinary/status') {
      const runtimeEnv = getRuntimeEnv();
      const missingKeys = getMissingCloudinaryEnvKeys(runtimeEnv);
      return jsonResponse({
        configured: missingKeys.length === 0,
        ...(missingKeys.length > 0 ? { missingKeys } : {}),
        runtime: 'netlify-functions-v2',
      });
    }

    if (method === 'GET' && apiPath === '/api/public-portal') {
      try {
        const result = await portalCache.get();
        if (result.version !== cachedSnapshotVersion || !cachedSnapshotJson) {
          cachedSnapshotJson = JSON.stringify(result.value);
          cachedSnapshotEtag = `"${crypto.createHash('sha1').update(cachedSnapshotJson).digest('hex').slice(0, 16)}"`;
          cachedSnapshotVersion = result.version;
        }
        const cacheHeaders = {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=60, s-maxage=120, stale-while-revalidate=600',
          ETag: cachedSnapshotEtag,
        };
        if (req.headers.get('if-none-match') === cachedSnapshotEtag) {
          return new Response(null, { status: 304, headers: cacheHeaders });
        }
        return new Response(cachedSnapshotJson, { status: 200, headers: cacheHeaders });
      } catch {
        return jsonResponse(
          { error: 'School portal data is temporarily busy. Please try again in a moment.' },
          503
        );
      }
    }

    if (method === 'POST' && apiPath === '/api/public-portal/invalidate') {
      const authResult = await verifyAdminFromRequest(req);
      if ('errorResponse' in authResult) return authResult.errorResponse;
      portalCache.invalidate();
      cachedSnapshotVersion = -1;
      cachedSnapshotJson = '';
      cachedSnapshotEtag = '';
      return jsonResponse({ invalidated: true });
    }

    if (method === 'POST' && apiPath === '/api/cloudinary/sign') {
      const authResult = await verifyAdminFromRequest(req);
      if ('errorResponse' in authResult) return authResult.errorResponse;
      const runtimeEnv = getRuntimeEnv();
      const cloudinaryEnv = readCloudinaryEnv(runtimeEnv);
      if (!cloudinaryEnv) {
        const missingKeys = getMissingCloudinaryEnvKeys(runtimeEnv);
        return jsonResponse(
          {
            error: `Server Cloudinary secrets are not configured in Netlify environment variables (missing: ${missingKeys.join(', ')}).`,
            missingKeys,
          },
          503
        );
      }
      const body = (await req.json().catch(() => ({}))) as {
        resourceType?: unknown;
        folder?: unknown;
      };
      const resourceType = parseResourceType(body.resourceType);
      if (!resourceType) {
        return jsonResponse({ error: 'Invalid resourceType. Expected "image" or "video".' }, 400);
      }
      return jsonResponse(createSignedUploadParams(cloudinaryEnv, resourceType, body.folder));
    }

  if (method === 'POST' && apiPath === '/api/cloudinary/delete') {
    const authResult = await verifyAdminFromRequest(req);
    if ('errorResponse' in authResult) return authResult.errorResponse;
    const cloudinaryEnv = readCloudinaryEnv(getRuntimeEnv());
    if (!cloudinaryEnv) {
      return jsonResponse({ error: 'Server Cloudinary credentials are not configured.' }, 503);
    }
    const body = (await req.json().catch(() => ({}))) as { urls?: unknown };
    if (!Array.isArray(body.urls) || body.urls.length === 0) {
      return jsonResponse({ error: 'Expected a non-empty "urls" array.' }, 400);
    }

    const assetMap = new Map<string, { resourceType: 'image' | 'video'; publicId: string }>();
    let skipped = 0;
    for (const url of body.urls.slice(0, 30)) {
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
        const signed = createSignedDestroyParams(cloudinaryEnv, asset.publicId, asset.resourceType);
        const params = new URLSearchParams({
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
              body: params.toString(),
              signal: AbortSignal.timeout(8_000),
            }
          );
          if (!resp.ok) {
            failed += 1;
            return;
          }
          const json = (await resp.json().catch(() => ({}))) as { result?: string };
          if (json.result === 'ok' || json.result === 'not found') deleted += 1;
          else failed += 1;
        } catch {
          failed += 1;
        }
      })
    );

    return jsonResponse({ deleted, failed, skipped });
  }

  if (method === 'POST' && apiPath === '/api/ai/chat') {
    const clientIp =
      req.headers.get('x-nf-client-connection-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'anonymous';
    if (isRateLimited(`chat:${clientIp}`, CHAT_MAX_PER_WINDOW)) {
      return jsonResponse(
        { error: 'Too many messages sent in a short time. Please wait a minute and try again.' },
        429
      );
    }
    const body = (await req.json().catch(() => ({}))) as { messages?: unknown };
    const messages = sanitizeMessages(body.messages);
    if (messages.length === 0) {
      return jsonResponse({ error: 'Please enter a valid message.' }, 400);
    }

    const encoder = new TextEncoder();
    const sseStream = new ReadableStream({
      async start(controller) {
        const sendEvent = (payload: unknown) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        };

        try {
          let portalData: PublicPortalPayload | null = portalCache.peek();
          if (!portalData) {
            try {
              const res = await Promise.race([
                portalCache.get(),
                new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
              ]);
              portalData = res ? res.value : null;
            } catch {
              portalData = null;
            }
          } else {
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

          if (useWebSearch) {
            sendEvent({ searching: true, status: 'Searching official education & web sources...' });
          }

          const candidateKeys = collectCandidateGeminiKeys(getRuntimeEnv(), SERVER_BACKUP_GEMINI_KEYS);
          const attempts = buildModelAttempts(candidateKeys, useWebSearch, cooldownTracker);

          let streamedAnyText = false;
          let sawQuotaError = false;
          const sources: Array<{ url: string; title?: string }> = [];

          const { GoogleGenAI } = await import('@google/genai');
          for (const attempt of attempts) {
            if (req.signal.aborted) break;
            try {
              const attemptStart = Date.now();
              let recordedLatency = false;
              const ai = new GoogleGenAI({
                apiKey: attempt.apiKey,
                httpOptions: {
                  headers: { 'User-Agent': 'aistudio-build' },
                  timeout: 25000,
                },
              });
              const stream = await ai.interactions.create(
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
                if (req.signal.aborted) break;
                if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
                  if (!recordedLatency) {
                    recordedLatency = true;
                    cooldownTracker.recordSuccess(attempt, Date.now() - attemptStart);
                  }
                  streamedAnyText = true;
                  sendEvent({ text: event.delta.text });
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
              if (streamedAnyText || req.signal.aborted) break;
            } catch (err) {
              cooldownTracker.markFailure(attempt, err);
              if (isQuotaOrRateLimitError(err)) sawQuotaError = true;
              if (streamedAnyText) {
                sendEvent({ error: 'Response stream was interrupted. Please try again.' });
                controller.close();
                return;
              }
            }
          }

          if (!streamedAnyText && !req.signal.aborted) {
            const fallbackReply = buildVerifiedSchoolFallback(lastUserMessage, portalData, sawQuotaError);
            for (const chunk of splitTextIntoStreamChunks(fallbackReply, 2)) {
              if (req.signal.aborted) break;
              sendEvent({ text: chunk });
              await new Promise((resolve) => setTimeout(resolve, 16));
            }
          }

          if (sources.length > 0 && !req.signal.aborted) {
            sendEvent({ sources });
          }

          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        } catch {
          sendEvent({ error: 'AI assistant is temporarily busy. Please try again in a moment.' });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(sseStream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Content-Encoding': 'identity',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  }

    return jsonResponse({ error: 'API route not found.' }, 404);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected server API error.';
    return jsonResponse({ error: msg }, 500);
  }
}

export const config = {
  path: '/api/*',
};
