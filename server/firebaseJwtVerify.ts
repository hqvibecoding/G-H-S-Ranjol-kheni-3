import crypto from 'node:crypto';

export interface VerifiedFirebaseToken {
  uid: string;
  email?: string;
  email_verified?: boolean;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;
let inFlightCertFetch: Promise<Record<string, string>> | null = null;

export function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 300;
  const match = cacheControl.match(/max-age\s*=\s*(\d+)/i);
  if (!match) return 300;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 86_400) : 300;
}

async function getGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && Object.keys(cachedCerts).length > 0 && now < certsExpiresAt) {
    return cachedCerts;
  }
  if (!forceRefresh && inFlightCertFetch) {
    return inFlightCertFetch;
  }

  const fetchPromise = (async () => {
    const res = await fetch(GOOGLE_CERTS_URL, {
      method: 'GET',
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      if (Object.keys(cachedCerts).length > 0) {
        return cachedCerts;
      }
      throw new Error(`Failed to fetch Firebase public keys (HTTP ${res.status}).`);
    }

    const data = (await res.json()) as Record<string, string>;
    if (!data || typeof data !== 'object' || Object.keys(data).length === 0) {
      throw new Error('Firebase public keys response was empty.');
    }
    const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
    cachedCerts = data;
    certsExpiresAt = Date.now() + maxAgeSec * 1000;
    return cachedCerts;
  })();

  inFlightCertFetch = fetchPromise;
  try {
    return await fetchPromise;
  } finally {
    if (inFlightCertFetch === fetchPromise) {
      inFlightCertFetch = null;
    }
  }
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const raw = Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(raw) as T;
}

function base64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

export function verifyJwtClaimsAndSignature(
  idToken: string,
  projectId: string,
  certs: Record<string, string>,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): VerifiedFirebaseToken {
  const parts = idToken.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerSeg);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm or missing key ID.');
  }

  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('UNKNOWN_KID');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerSeg}.${payloadSeg}`);
  verifier.end();
  const sigValid = verifier.verify(cert, base64UrlToBuffer(sigSeg));
  if (!sigValid) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadSeg);

  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (payload.aud !== projectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (typeof payload.sub !== 'string' || !payload.sub.trim() || payload.sub.length > 128) {
    throw new Error('Firebase ID token missing valid subject.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
    throw new Error('Firebase ID token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSeconds + 300) {
    throw new Error('Firebase ID token issued-at timestamp is invalid.');
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSeconds + 300) {
    throw new Error('Firebase ID token auth_time is invalid.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    email_verified: payload.email_verified === true,
  };
}

/**
 * Verifies a Firebase Auth ID token using Google's official public X.509 certificates
 * and Node's built-in crypto module — zero firebase-admin dependency required in serverless functions.
 */
export async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string
): Promise<VerifiedFirebaseToken> {
  if (!idToken.trim() || !projectId.trim()) {
    throw new Error('Missing Firebase ID token or projectId.');
  }

  let certs = await getGooglePublicCerts(false);
  try {
    return verifyJwtClaimsAndSignature(idToken, projectId, certs);
  } catch (err) {
    if (err instanceof Error && err.message === 'UNKNOWN_KID') {
      certs = await getGooglePublicCerts(true);
      return verifyJwtClaimsAndSignature(idToken, projectId, certs);
    }
    throw err;
  }
}
