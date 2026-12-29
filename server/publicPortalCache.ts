export interface FirestoreRestValue {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string | number;
  doubleValue?: number | string;
  timestampValue?: string;
  stringValue?: string;
  bytesValue?: string;
  referenceValue?: string;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
}

export interface FirestoreRestDocument {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
}

export interface PublicPortalPayload {
  collegeInfo: Record<string, unknown> | null;
  faculty: Record<string, unknown>[];
  academicResults: Record<string, unknown>[];
  events: Record<string, unknown>[];
  eventCategories: Record<string, unknown>[];
  sports: Record<string, unknown>[];
  videos: Record<string, unknown>[];
  drawings: Record<string, unknown>[];
  achievements: Record<string, unknown>[];
  students: Record<string, unknown>[];
  timeline: Record<string, unknown>[];
  isCloudInitialized: boolean;
  fetchedAt: string;
}

export function decodeFirestoreValue(value: FirestoreRestValue | undefined): unknown {
  if (!value) return null;
  if ('nullValue' in value) return null;
  if ('booleanValue' in value) return Boolean(value.booleanValue);
  if ('integerValue' in value) {
    const n = Number(value.integerValue);
    return Number.isFinite(n) ? n : 0;
  }
  if ('doubleValue' in value) {
    const n = Number(value.doubleValue);
    return Number.isFinite(n) ? n : 0;
  }
  if ('timestampValue' in value) return value.timestampValue ?? '';
  if ('stringValue' in value) return value.stringValue ?? '';
  if ('referenceValue' in value) return value.referenceValue ?? '';
  if ('arrayValue' in value) {
    return (value.arrayValue?.values ?? []).map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in value) {
    const out: Record<string, unknown> = {};
    const fields = value.mapValue?.fields ?? {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function decodeFirestoreDocument(
  doc: FirestoreRestDocument | null | undefined
): Record<string, unknown> | null {
  if (!doc || !doc.name) return null;
  const parts = doc.name.split('/');
  const id = parts[parts.length - 1] ?? '';
  const out: Record<string, unknown> = { id };
  const fields = doc.fields ?? {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

function sortByNumberField(
  items: Record<string, unknown>[],
  field: string
): Record<string, unknown>[] {
  return [...items].sort((a, b) => Number(a[field] ?? 0) - Number(b[field] ?? 0));
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

async function runCollectionQuery(
  baseUrl: string,
  collectionId: string,
  limitCount: number
): Promise<{ ok: boolean; status: number; docs: Record<string, unknown>[] }> {
  const res = await fetchJsonWithTimeout(`${baseUrl}:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        limit: limitCount,
      },
    }),
  });
  if (!res.ok || !Array.isArray(res.data)) {
    return { ok: false, status: res.status, docs: [] };
  }
  const docs: Record<string, unknown>[] = [];
  for (const row of res.data) {
    const docObj = (row as { document?: FirestoreRestDocument }).document;
    const decoded = decodeFirestoreDocument(docObj);
    if (decoded) {
      docs.push(decoded);
    }
  }
  return { ok: true, status: res.status, docs };
}

export async function fetchPublicPortalFromFirestoreRest(
  projectId: string,
  databaseId: string
): Promise<PublicPortalPayload> {
  const safeProject = encodeURIComponent(projectId.trim());
  const safeDb = encodeURIComponent((databaseId || '(default)').trim());
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${safeProject}/databases/${safeDb}/documents`;

  const [
    metaRes,
    collegeRes,
    facultyRes,
    academicRes,
    eventsRes,
    categoriesRes,
    sportsRes,
    videosRes,
    drawingsRes,
    achievementsRes,
    timelineRes,
  ] = await Promise.all([
    fetchJsonWithTimeout(`${baseUrl}/meta/seedStatus`),
    fetchJsonWithTimeout(`${baseUrl}/collegeInfo/main`),
    runCollectionQuery(baseUrl, 'faculty', 100),
    runCollectionQuery(baseUrl, 'academicResults', 30),
    runCollectionQuery(baseUrl, 'events', 60),
    runCollectionQuery(baseUrl, 'eventCategories', 40),
    runCollectionQuery(baseUrl, 'sports', 60),
    runCollectionQuery(baseUrl, 'videos', 50),
    runCollectionQuery(baseUrl, 'drawings', 80),
    runCollectionQuery(baseUrl, 'achievements', 80),
    runCollectionQuery(baseUrl, 'timeline', 60),
  ]);

  // If every core collection query failed (not 404), surface an error so stale cache can serve traffic
  const allHardFailed = [
    facultyRes,
    eventsRes,
    sportsRes,
    videosRes,
    timelineRes,
  ].every((r) => !r.ok && r.status !== 404);
  if (allHardFailed) {
    throw new Error('Firestore public REST read temporarily unavailable.');
  }

  const metaDoc = metaRes.ok
    ? decodeFirestoreDocument(metaRes.data as FirestoreRestDocument)
    : null;
  const collegeDoc = collegeRes.ok
    ? decodeFirestoreDocument(collegeRes.data as FirestoreRestDocument)
    : null;

  return {
    collegeInfo: collegeDoc,
    faculty: sortByNumberField(facultyRes.docs, 'displayOrder'),
    academicResults: academicRes.docs,
    events: eventsRes.docs,
    eventCategories: sortByNumberField(categoriesRes.docs, 'displayOrder'),
    sports: sportsRes.docs,
    videos: sortByNumberField(videosRes.docs, 'displayOrder'),
    drawings: sortByNumberField(drawingsRes.docs, 'displayOrder'),
    achievements: sortByNumberField(achievementsRes.docs, 'displayOrder'),
    // Public endpoint never exposes unconsented student records
    students: [],
    timeline: sortByNumberField(timelineRes.docs, 'sortYear'),
    isCloudInitialized: Boolean(metaDoc && metaDoc.initialized === true),
    fetchedAt: new Date().toISOString(),
  };
}

export interface PortalCacheOptions<T> {
  ttlMs: number;
  staleTtlMs: number;
  fetcher: () => Promise<T>;
  now?: () => number;
}

export interface PortalCacheResult<T> {
  value: T;
  source: 'cache-fresh' | 'cache-stale' | 'origin' | 'cache-stale-fallback';
  version: number;
}

/**
 * High-concurrency in-memory cache with single-flight coalescing and
 * stale-while-revalidate protection so 20,000+ visitors trigger at most
 * one upstream Firestore read batch per TTL window.
 */
export function createPublicPortalCache<T>(options: PortalCacheOptions<T>) {
  const nowFn = options.now ?? (() => Date.now());
  let cachedValue: T | null = null;
  let cachedAt = 0;
  let version = 0;
  let inFlight: Promise<T> | null = null;

  const refresh = async (): Promise<T> => {
    if (inFlight) return inFlight;
    inFlight = options
      .fetcher()
      .then((value) => {
        cachedValue = value;
        cachedAt = nowFn();
        version += 1;
        return value;
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };

  const get = async (): Promise<PortalCacheResult<T>> => {
    const age = cachedValue !== null ? nowFn() - cachedAt : Infinity;

    if (cachedValue !== null && age < options.ttlMs) {
      return { value: cachedValue, source: 'cache-fresh', version };
    }

    if (cachedValue !== null && age < options.staleTtlMs) {
      // Serve instantly while refreshing once in the background
      void refresh().catch(() => {
        /* retain stale cache during upstream hiccup */
      });
      return { value: cachedValue, source: 'cache-stale', version };
    }

    try {
      const fresh = await refresh();
      return { value: fresh, source: 'origin', version };
    } catch (err) {
      if (cachedValue !== null) {
        return { value: cachedValue, source: 'cache-stale-fallback', version };
      }
      throw err;
    }
  };

  const peek = (): T | null => cachedValue;

  const invalidate = (): void => {
    cachedValue = null;
    cachedAt = 0;
    version += 1;
  };

  return { get, peek, invalidate };
}
