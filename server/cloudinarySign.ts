import crypto from 'node:crypto';

export type CloudinaryResourceType = 'image' | 'video';

export interface CloudinaryEnvConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export interface SignedUploadParams {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  resourceType: CloudinaryResourceType;
  signature: string;
}

export interface CloudinaryAssetRef {
  resourceType: CloudinaryResourceType;
  publicId: string;
}

export interface SignedDestroyParams {
  cloudName: string;
  apiKey: string;
  resourceType: CloudinaryResourceType;
  publicId: string;
  timestamp: number;
  invalidate: boolean;
  signature: string;
}

const ALLOWED_FOLDERS = new Set<string>([
  'ghs_school/images',
  'ghs_school/videos',
]);

const ALLOWED_ASSET_PREFIX = 'ghs_school/';
const SAFE_PUBLIC_ID_PATTERN = /^ghs_school\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/;

export function readCloudinaryEnv(
  env: Record<string, string | undefined>
): CloudinaryEnvConfig | null {
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim() ?? '';
  const apiKey = env.CLOUDINARY_API_KEY?.trim() ?? '';
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim() ?? '';
  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }
  return { cloudName, apiKey, apiSecret };
}

export function getMissingCloudinaryEnvKeys(
  env: Record<string, string | undefined>
): string[] {
  const missing: string[] = [];
  if (!env.CLOUDINARY_CLOUD_NAME?.trim()) missing.push('CLOUDINARY_CLOUD_NAME');
  if (!env.CLOUDINARY_API_KEY?.trim()) missing.push('CLOUDINARY_API_KEY');
  if (!env.CLOUDINARY_API_SECRET?.trim()) missing.push('CLOUDINARY_API_SECRET');
  return missing;
}

export function resolveUploadFolder(
  resourceType: CloudinaryResourceType,
  requestedFolder?: unknown
): string {
  if (typeof requestedFolder === 'string') {
    const trimmed = requestedFolder.trim();
    if (ALLOWED_FOLDERS.has(trimmed)) {
      return trimmed;
    }
  }
  return resourceType === 'video' ? 'ghs_school/videos' : 'ghs_school/images';
}

export function parseResourceType(raw: unknown): CloudinaryResourceType | null {
  if (raw === 'image' || raw === 'video') {
    return raw;
  }
  return null;
}

export function computeCloudinarySignature(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const sortedEntries = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return crypto
    .createHash('sha1')
    .update(`${sortedEntries}${apiSecret}`)
    .digest('hex');
}

export function createSignedUploadParams(
  config: CloudinaryEnvConfig,
  resourceType: CloudinaryResourceType,
  requestedFolder?: unknown,
  nowMs: number = Date.now()
): SignedUploadParams {
  const timestamp = Math.floor(nowMs / 1000);
  const folder = resolveUploadFolder(resourceType, requestedFolder);
  const signature = computeCloudinarySignature(
    { folder, timestamp },
    config.apiSecret
  );
  return {
    cloudName: config.cloudName,
    apiKey: config.apiKey,
    timestamp,
    folder,
    resourceType,
    signature,
  };
}

const CLOUDINARY_TRANSFORM_KEYS = new Set([
  'w', 'h', 'c', 'f', 'q', 'g', 'dpr', 'fl', 'e', 'ar', 'b', 'bo', 'r',
  'x', 'y', 'z', 't', 'l', 'u', 'o', 'a', 'dn', 'br', 'so', 'eo', 'du',
  'ac', 'vc', 'fps', 'sp', 'pg', 'cs', 'co', 'if', 'ki', 'dl', 'vs',
]);

function isTransformToken(token: string): boolean {
  const underscoreIdx = token.indexOf('_');
  if (underscoreIdx <= 0) return false;
  const key = token.slice(0, underscoreIdx);
  return CLOUDINARY_TRANSFORM_KEYS.has(key);
}

function isTransformSegment(segment: string): boolean {
  if (!segment) return false;
  if (/^v\d+$/.test(segment)) return false;
  const tokens = segment.split(',');
  return tokens.length > 0 && tokens.every(isTransformToken);
}

/**
 * Safely parses a Cloudinary delivery URL and extracts { resourceType, publicId }
 * ONLY if it belongs to expectedCloudName and lives inside the ghs_school/ folder.
 */
export function extractCloudinaryAsset(
  rawUrl: unknown,
  expectedCloudName: string
): CloudinaryAssetRef | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  // Reject raw or percent-encoded path traversal before URL normalization strips it
  if (
    trimmed.includes('\\') ||
    /(?:^|\/)(?:\.|%2e){2}(?:\/|$|\?|#)/i.test(trimmed)
  ) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') return null;

  const segments = parsed.pathname
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return '';
      }
    });

  // Minimum: <cloudName>/<resourceType>/upload/<publicId...>
  if (segments.length < 4) return null;
  const [cloudName, rawResourceType, deliveryType, ...rest] = segments;

  if (cloudName !== expectedCloudName) return null;
  const resourceType = parseResourceType(rawResourceType);
  if (!resourceType) return null;
  if (deliveryType !== 'upload') return null;

  // Reject path traversal or empty/backslash segments after decoding
  if (rest.some((s) => !s || s === '..' || s === '.' || s.includes('\\'))) {
    return null;
  }

  // Skip leading transformation segments and optional version segment (v123456)
  let idx = 0;
  while (idx < rest.length && isTransformSegment(rest[idx])) {
    idx += 1;
  }
  if (idx < rest.length && /^v\d+$/.test(rest[idx])) {
    idx += 1;
  }

  const assetParts = rest.slice(idx);
  if (assetParts.length === 0) return null;

  const joined = assetParts.join('/');
  if (
    !joined.startsWith(ALLOWED_ASSET_PREFIX) ||
    (!joined.startsWith('ghs_school/images/') && !joined.startsWith('ghs_school/videos/'))
  ) {
    return null;
  }

  const withoutExt = joined.replace(/\.[a-zA-Z0-9]{2,5}$/, '');
  if (!SAFE_PUBLIC_ID_PATTERN.test(withoutExt)) return null;

  return { resourceType, publicId: withoutExt };
}

export function createSignedDestroyParams(
  config: CloudinaryEnvConfig,
  publicId: string,
  resourceType: CloudinaryResourceType,
  nowMs: number = Date.now()
): SignedDestroyParams {
  const timestamp = Math.floor(nowMs / 1000);
  const signature = computeCloudinarySignature(
    { invalidate: 'true', public_id: publicId, timestamp },
    config.apiSecret
  );
  return {
    cloudName: config.cloudName,
    apiKey: config.apiKey,
    resourceType,
    publicId,
    timestamp,
    invalidate: true,
    signature,
  };
}

