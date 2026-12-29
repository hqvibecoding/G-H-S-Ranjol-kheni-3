import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import {
  BOOTSTRAPPED_ADMIN_EMAILS,
  OperationType,
  auth,
  db,
  handleFirestoreError,
  storage,
} from '../firebase';
import { getSamplePortalData } from '../data/sampleData';
import { filterReplacedCloudinaryUrls, getManagedCloudinaryAssetKey } from '../utils/portalLogic';
import type {
  AcademicResult,
  AchievementPhoto,
  AdminUser,
  CollegeEvent,
  CollegeInfo,
  CollegeVideo,
  DrawingItem,
  EventCategory,
  FacultyMember,
  PortalData,
  SportsAchievement,
  StudentMemory,
  TimelineMilestone,
} from '../types/portal';
import { formatStorageErrorMessage } from '../utils/portalLogic';
import {
  compressImageForUpload,
  validateImageFile,
  validateVideoFile,
} from '../utils/mediaUpload';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export interface CloudinaryCleanupResult {
  attempted: number;
  deleted: number;
  failed: number;
  skipped: number;
  reason?: string;
}

const EMPTY_CLEANUP: CloudinaryCleanupResult = {
  attempted: 0,
  deleted: 0,
  failed: 0,
  skipped: 0,
};

function collectMediaUrls(record: Record<string, unknown> | undefined | null): string[] {
  if (!record) return [];
  const found: string[] = [];
  const add = (val: unknown) => {
    if (typeof val === 'string' && val.trim()) {
      found.push(val.trim());
    } else if (Array.isArray(val)) {
      val.forEach((entry) => {
        if (typeof entry === 'string' && entry.trim()) found.push(entry.trim());
      });
    }
  };
  add(record.photoUrl);
  add(record.imageUrl);
  add(record.achievementPhotos);
  add(record.bannerImageUrl);
  add(record.coverImageUrl);
  add(record.galleryImages);
  add(record.playerPhotoUrl);
  add(record.awardPhotoUrl);
  add(record.videoUrl);
  add(record.mediaUrl);
  add(record.thumbnailUrl);
  add(record.heroImageUrl);
  add(record.heroImages);
  return found;
}

export function isManagedCloudinaryUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') return false;
    const path = parsed.pathname;
    return (
      path.includes('/upload/') &&
      (path.includes('/ghs_school/images/') || path.includes('/ghs_school/videos/'))
    );
  } catch {
    return false;
  }
}

/**
 * Deletes managed Cloudinary media assets via the authenticated server endpoint.
 * Never runs before Firestore writes/deletes succeed, preventing broken links.
 */
export async function deleteCloudinaryAssets(urls: string[]): Promise<CloudinaryCleanupResult> {
  const seenKeys = new Set<string>();
  const unique: string[] = [];
  for (const raw of urls) {
    const trimmed = raw.trim();
    if (!trimmed || !isManagedCloudinaryUrl(trimmed)) continue;
    const assetKey = getManagedCloudinaryAssetKey(trimmed);
    if (assetKey) {
      if (seenKeys.has(assetKey)) continue;
      seenKeys.add(assetKey);
    } else if (unique.includes(trimmed)) {
      continue;
    }
    unique.push(trimmed);
  }
  if (unique.length === 0) return EMPTY_CLEANUP;
  const user = auth.currentUser;
  if (!user) {
    return {
      attempted: unique.length,
      deleted: 0,
      failed: unique.length,
      skipped: 0,
      reason: 'Sign in as admin to remove files from Cloudinary.',
    };
  }

  let idToken = '';
  try {
    idToken = await user.getIdToken();
  } catch {
    return {
      attempted: unique.length,
      deleted: 0,
      failed: unique.length,
      skipped: 0,
      reason: 'Could not verify admin session for Cloudinary cleanup.',
    };
  }

  let deleted = 0;
  let failed = 0;
  let skipped = 0;
  let reason: string | undefined;

  const chunkSize = 30;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    try {
      const resp = await fetch('/api/cloudinary/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ urls: chunk }),
      });
      if (!resp.ok) {
        failed += chunk.length;
        const body = (await resp.json().catch(() => ({}))) as { error?: string };
        reason = body.error || `Cloudinary delete returned status ${resp.status}.`;
        continue;
      }
      const data = (await resp.json().catch(() => ({}))) as {
        deleted?: number;
        failed?: number;
        skipped?: number;
      };
      deleted += Number(data.deleted ?? 0);
      failed += Number(data.failed ?? 0);
      skipped += Number(data.skipped ?? 0);
    } catch {
      failed += chunk.length;
      reason = 'Network error while deleting old media from Cloudinary.';
    }
  }

  return { attempted: unique.length, deleted, failed, skipped, reason };
}

export async function cleanupReplacedCloudinaryUrls(
  previousUrls: string[],
  nextUrls: string[]
): Promise<CloudinaryCleanupResult> {
  const removed = filterReplacedCloudinaryUrls(previousUrls, nextUrls).filter(
    isManagedCloudinaryUrl
  );
  if (removed.length === 0) return EMPTY_CLEANUP;
  return deleteCloudinaryAssets(removed);
}

export async function checkIsAdminUser(): Promise<{
  isAdmin: boolean;
  role: 'super_admin' | 'editor' | null;
  isBootstrapped: boolean;
}> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { isAdmin: false, role: null, isBootstrapped: false };
  }
  if (BOOTSTRAPPED_ADMIN_EMAILS.includes((user.email ?? '').toLowerCase())) {
    return { isAdmin: true, role: 'super_admin', isBootstrapped: true };
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (snap.exists()) {
      const data = snap.data() as { role?: 'super_admin' | 'editor' };
      return {
        isAdmin: true,
        role: data.role ?? 'editor',
        isBootstrapped: false,
      };
    }
    return { isAdmin: false, role: null, isBootstrapped: false };
  } catch {
    return { isAdmin: false, role: null, isBootstrapped: false };
  }
}

const PUBLIC_CACHE_KEY = 'college_portal_public_cache_v10_ghs_v2';
const PUBLIC_CACHE_TTL_MS = 2 * 60 * 1000;
const PUBLIC_CACHE_STALE_MS = 24 * 60 * 60 * 1000;
let inFlightPublicLoad: Promise<PortalData> | null = null;

function readCachedPortalEntry(): { savedAt: number; data: PortalData } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PUBLIC_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; data?: PortalData };
    if (!parsed.savedAt || !parsed.data) return null;
    return { savedAt: parsed.savedAt, data: parsed.data };
  } catch {
    return null;
  }
}

export function getCachedPortalData(): PortalData | null {
  const entry = readCachedPortalEntry();
  if (!entry) return null;
  if (Date.now() - entry.savedAt > PUBLIC_CACHE_TTL_MS) return null;
  return entry.data;
}

/**
 * Returns cached public data up to 24h old for instant 0ms hero & faculty paint,
 * while loadPortalData quietly refreshes fresh data in the background.
 */
export function getStaleCachedPortalData(): PortalData | null {
  const entry = readCachedPortalEntry();
  if (!entry) return null;
  if (Date.now() - entry.savedAt > PUBLIC_CACHE_STALE_MS) return null;
  return entry.data;
}

function setCachedPortalData(data: PortalData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PUBLIC_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), data })
    );
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

async function invalidateServerCache(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const token = await user.getIdToken();
    await fetch('/api/public-portal/invalidate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    /* server TTL expires automatically even if offline */
  }
}

export function clearCachedPortalData(invalidateServer = true): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PUBLIC_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
  if (invalidateServer && auth.currentUser) {
    void invalidateServerCache();
  }
}

async function fetchPublicSnapshotFromApi(
  fallback: PortalData
): Promise<PortalData | null> {
  try {
    let raw: Partial<PortalData> | null = null;
    const win = typeof window !== 'undefined'
      ? (window as Window & { __ghsPortalPrefetch?: Promise<Partial<PortalData> | null> })
      : null;
    if (win?.__ghsPortalPrefetch) {
      const pending = win.__ghsPortalPrefetch;
      delete win.__ghsPortalPrefetch;
      raw = await pending;
    }
    if (!raw) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 5000);
      const res = await fetch('/api/public-portal', {
        method: 'GET',
        credentials: 'same-origin',
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (!res.ok) return null;
      raw = (await res.json()) as Partial<PortalData>;
    }
    if (!raw) return null;
    const isCloudInitialized = Boolean(raw.isCloudInitialized);
    return {
      collegeInfo: raw.collegeInfo
        ? ({ ...fallback.collegeInfo, ...raw.collegeInfo } as CollegeInfo)
        : fallback.collegeInfo,
      faculty: Array.isArray(raw.faculty) && raw.faculty.length > 0
        ? (raw.faculty as FacultyMember[])
        : isCloudInitialized
        ? []
        : fallback.faculty,
      academicResults: Array.isArray(raw.academicResults) && raw.academicResults.length > 0
        ? (raw.academicResults as AcademicResult[])
        : isCloudInitialized
        ? []
        : fallback.academicResults,
      events: Array.isArray(raw.events) && raw.events.length > 0
        ? (raw.events as CollegeEvent[])
        : isCloudInitialized
        ? []
        : fallback.events,
      eventCategories: Array.isArray(raw.eventCategories) && raw.eventCategories.length > 0
        ? (raw.eventCategories as EventCategory[])
        : isCloudInitialized
        ? []
        : fallback.eventCategories,
      sports: Array.isArray(raw.sports) && raw.sports.length > 0
        ? (raw.sports as SportsAchievement[])
        : isCloudInitialized
        ? []
        : fallback.sports,
      videos: Array.isArray(raw.videos) && raw.videos.length > 0
        ? (raw.videos as CollegeVideo[])
        : isCloudInitialized
        ? []
        : fallback.videos,
      drawings: Array.isArray(raw.drawings) && raw.drawings.length > 0
        ? (raw.drawings as DrawingItem[])
        : isCloudInitialized
        ? []
        : fallback.drawings,
      achievements: Array.isArray(raw.achievements) && raw.achievements.length > 0
        ? (raw.achievements as AchievementPhoto[])
        : isCloudInitialized
        ? []
        : fallback.achievements,
      students: isCloudInitialized ? [] : fallback.students,
      timeline: Array.isArray(raw.timeline) && raw.timeline.length > 0
        ? (raw.timeline as TimelineMilestone[])
        : isCloudInitialized
        ? []
        : fallback.timeline,
      isCloudInitialized,
    };
  } catch {
    return null;
  }
}

export async function loadPortalData(
  includeUnconsentedStudents = false,
  bypassCache = false
): Promise<PortalData> {
  const fallback = getSamplePortalData();

  if (!includeUnconsentedStudents && !bypassCache) {
    const cached = getCachedPortalData();
    if (cached) return cached;
    if (inFlightPublicLoad) return inFlightPublicLoad;
  }

  const performLoad = async (): Promise<PortalData> => {
    try {
      // Public visitors read from single-flight cached /api/public-portal (protects Firestore quota for 20k+ users)
      if (!includeUnconsentedStudents && !bypassCache) {
        const apiData = await fetchPublicSnapshotFromApi(fallback);
        if (apiData) {
          setCachedPortalData(apiData);
          return apiData;
        }
      }

      const [
        metaSnap,
        collegeSnap,
        facultySnap,
        academicSnap,
        eventsSnap,
        categoriesSnap,
        sportsSnap,
        videosSnap,
        drawingsSnap,
        achievementsSnap,
        studentsSnap,
        timelineSnap,
      ] = await Promise.all([
        getDoc(doc(db, 'meta', 'seedStatus')),
        getDoc(doc(db, 'collegeInfo', 'main')),
        getDocs(query(collection(db, 'faculty'), orderBy('displayOrder', 'asc'), limit(100))),
        getDocs(query(collection(db, 'academicResults'), limit(30))),
        getDocs(query(collection(db, 'events'), limit(60))),
        getDocs(query(collection(db, 'eventCategories'), orderBy('displayOrder', 'asc'), limit(40))),
        getDocs(query(collection(db, 'sports'), limit(60))),
        getDocs(query(collection(db, 'videos'), orderBy('displayOrder', 'asc'), limit(50))),
        getDocs(query(collection(db, 'drawings'), orderBy('displayOrder', 'asc'), limit(80))).catch(() => null),
        getDocs(query(collection(db, 'achievements'), orderBy('displayOrder', 'asc'), limit(80))).catch(() => null),
        includeUnconsentedStudents
          ? getDocs(query(collection(db, 'students'), limit(120))).catch(() => null)
          : Promise.resolve(null),
        getDocs(query(collection(db, 'timeline'), orderBy('sortYear', 'asc'), limit(60))),
      ]);

      const isCloudInitialized = metaSnap.exists() && Boolean(metaSnap.data()?.initialized);

      const collegeInfo: CollegeInfo = collegeSnap.exists()
        ? ({ id: collegeSnap.id, ...collegeSnap.data() } as CollegeInfo)
        : fallback.collegeInfo;

      const faculty: FacultyMember[] = !facultySnap.empty
        ? facultySnap.docs.map((d) => ({ id: d.id, ...d.data() } as FacultyMember))
        : isCloudInitialized
        ? []
        : fallback.faculty;

      const academicResults: AcademicResult[] = !academicSnap.empty
        ? academicSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AcademicResult))
        : isCloudInitialized
        ? []
        : fallback.academicResults;

      const events: CollegeEvent[] = !eventsSnap.empty
        ? eventsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as CollegeEvent))
        : isCloudInitialized
        ? []
        : fallback.events;

      const eventCategories: EventCategory[] = !categoriesSnap.empty
        ? categoriesSnap.docs.map((d) => ({ id: d.id, ...d.data() } as EventCategory))
        : isCloudInitialized
        ? []
        : fallback.eventCategories;

      const sports: SportsAchievement[] = !sportsSnap.empty
        ? sportsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as SportsAchievement))
        : isCloudInitialized
        ? []
        : fallback.sports;

      const videos: CollegeVideo[] = !videosSnap.empty
        ? videosSnap.docs.map((d) => ({ id: d.id, ...d.data() } as CollegeVideo))
        : isCloudInitialized
        ? []
        : fallback.videos;

      const drawings: DrawingItem[] =
        drawingsSnap && !drawingsSnap.empty
          ? drawingsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as DrawingItem))
          : isCloudInitialized
          ? []
          : fallback.drawings;

      const achievements: AchievementPhoto[] =
        achievementsSnap && !achievementsSnap.empty
          ? achievementsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AchievementPhoto))
          : isCloudInitialized
          ? []
          : fallback.achievements;

      const students: StudentMemory[] =
        studentsSnap && !studentsSnap.empty
          ? studentsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as StudentMemory))
          : isCloudInitialized
          ? []
          : fallback.students;

      const timeline: TimelineMilestone[] = !timelineSnap.empty
        ? timelineSnap.docs.map((d) => ({ id: d.id, ...d.data() } as TimelineMilestone))
        : isCloudInitialized
        ? []
        : fallback.timeline;

      const result: PortalData = {
        collegeInfo,
        faculty,
        academicResults,
        events,
        eventCategories,
        sports,
        videos,
        drawings,
        achievements,
        students,
        timeline,
        isCloudInitialized,
      };

      if (!includeUnconsentedStudents) {
        setCachedPortalData(result);
      }

      return result;
    } catch (error) {
      console.warn('Falling back to sample preview data:', error);
      return fallback;
    }
  };

  if (!includeUnconsentedStudents && !bypassCache) {
    inFlightPublicLoad = performLoad().finally(() => {
      inFlightPublicLoad = null;
    });
    return inFlightPublicLoad;
  }

  return performLoad();
}

export async function initializeDatabaseWithSampleData(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin authentication required.');

  const sample = getSamplePortalData();
  const batch = writeBatch(db);

  try {
    const { id: _cid, updatedAt: _cu, ...collegeFields } = sample.collegeInfo;
    batch.set(
      doc(db, 'collegeInfo', 'main'),
      stripUndefined({
        ...collegeFields,
        updatedAt: serverTimestamp(),
      })
    );

    for (const f of sample.faculty) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = f;
      batch.set(
        doc(db, 'faculty', id),
        stripUndefined({
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const r of sample.academicResults) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = r;
      batch.set(
        doc(db, 'academicResults', id),
        stripUndefined({
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const cat of sample.eventCategories) {
      const { id, createdAt: _c, ...fields } = cat;
      batch.set(
        doc(db, 'eventCategories', id),
        stripUndefined({
          ...fields,
          createdAt: serverTimestamp(),
        })
      );
    }

    for (const ev of sample.events) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = ev;
      batch.set(
        doc(db, 'events', id),
        stripUndefined({
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const sp of sample.sports) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = sp;
      batch.set(
        doc(db, 'sports', id),
        stripUndefined({
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const st of sample.students) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = st;
      batch.set(
        doc(db, 'students', id),
        stripUndefined({
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const tl of sample.timeline) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = tl;
      batch.set(
        doc(db, 'timeline', id),
        stripUndefined({
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const vid of sample.videos) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = vid;
      batch.set(
        doc(db, 'videos', id),
        stripUndefined({
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const drw of sample.drawings) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = drw;
      batch.set(
        doc(db, 'drawings', id),
        stripUndefined({
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const ach of sample.achievements) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = ach;
      batch.set(
        doc(db, 'achievements', id),
        stripUndefined({
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    batch.set(doc(db, 'meta', 'seedStatus'), {
      initialized: true,
      initializedBy: uid,
      initializedAt: serverTimestamp(),
    });

    await batch.commit();
    clearCachedPortalData(false);
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/seedStatus');
  }
}

export type DeletableCollection =
  | 'faculty'
  | 'academicResults'
  | 'events'
  | 'eventCategories'
  | 'sports'
  | 'students'
  | 'timeline'
  | 'videos'
  | 'drawings'
  | 'achievements';

export async function initializeCloudExcludingRecord(
  currentData: PortalData,
  excludeCollection: DeletableCollection,
  excludeId: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error(
      'Please sign in with the authorized school Google Admin account to delete items from Firestore.'
    );
  }

  const batch = writeBatch(db);
  try {
    const { id: _cid, updatedAt: _cu, ...collegeFields } = currentData.collegeInfo;
    batch.set(
      doc(db, 'collegeInfo', 'main'),
      stripUndefined({
        ...collegeFields,
        updatedAt: serverTimestamp(),
      })
    );

    const pushCollection = <T extends { id: string; createdAt?: unknown; updatedAt?: unknown }>(
      name: DeletableCollection,
      items: T[],
      hasUpdatedAt = true
    ) => {
      for (const item of items) {
        if (name === excludeCollection && item.id === excludeId) continue;
        const { id, createdAt: _c, updatedAt: _u, ...fields } = item;
        batch.set(
          doc(db, name, id),
          stripUndefined({
            ...fields,
            createdAt: serverTimestamp(),
            ...(hasUpdatedAt ? { updatedAt: serverTimestamp() } : {}),
          })
        );
      }
    };

    pushCollection('faculty', currentData.faculty);
    pushCollection('academicResults', currentData.academicResults);
    pushCollection('eventCategories', currentData.eventCategories, false);
    pushCollection('events', currentData.events);
    pushCollection('sports', currentData.sports);
    pushCollection('videos', currentData.videos);
    pushCollection('drawings', currentData.drawings);
    pushCollection('achievements', currentData.achievements);
    pushCollection('students', currentData.students);
    pushCollection('timeline', currentData.timeline);

    batch.set(doc(db, 'meta', 'seedStatus'), {
      initialized: true,
      initializedBy: uid,
      initializedAt: serverTimestamp(),
    });

    await batch.commit();
    clearCachedPortalData(false);
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${excludeCollection}/${excludeId}`);
  }
}

export async function clearAllDemoData(currentCollegeInfo: CollegeInfo): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error(
      'Please sign in with the authorized school Google Admin account to remove demo data.'
    );
  }

  const sample = getSamplePortalData();
  const sampleCategoryIds = new Set(sample.eventCategories.map((c) => c.id));
  const collectionsWithSampleFlag: DeletableCollection[] = [
    'faculty',
    'academicResults',
    'events',
    'sports',
    'videos',
    'drawings',
    'achievements',
    'students',
    'timeline',
  ];

  let removedCount = 0;
  const mediaToDelete: string[] = [];
  try {
    const batch = writeBatch(db);

    for (const colName of collectionsWithSampleFlag) {
      const snap = await getDocs(collection(db, colName));
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown> & { isSample?: boolean };
        if (data.isSample === true) {
          mediaToDelete.push(...collectMediaUrls(data));
          batch.delete(docSnap.ref);
          removedCount += 1;
        }
      });
    }

    const catSnap = await getDocs(collection(db, 'eventCategories'));
    catSnap.forEach((docSnap) => {
      if (sampleCategoryIds.has(docSnap.id)) {
        batch.delete(docSnap.ref);
        removedCount += 1;
      }
    });

    const { id: _cid, updatedAt: _cu, ...collegeFields } = currentCollegeInfo;
    const isDemoAssetUrl = (u: string | undefined) =>
      typeof u === 'string' && u.trim().startsWith('/src/assets/images/');
    const cleanedHeroImages = (collegeFields.heroImages ?? [])
      .map((u) => u.trim())
      .filter((u) => Boolean(u) && !isDemoAssetUrl(u));
    const cleanedHeroUrl =
      cleanedHeroImages[0] ??
      (isDemoAssetUrl(collegeFields.heroImageUrl) ? '' : collegeFields.heroImageUrl ?? '');
    batch.set(
      doc(db, 'collegeInfo', 'main'),
      stripUndefined({
        ...collegeFields,
        heroImages: cleanedHeroImages,
        heroImageUrl: cleanedHeroUrl,
        isSamplePreview: false,
        updatedAt: serverTimestamp(),
      })
    );

    batch.set(doc(db, 'meta', 'seedStatus'), {
      initialized: true,
      initializedBy: uid,
      initializedAt: serverTimestamp(),
    });

    await batch.commit();
    clearCachedPortalData(false);
    if (mediaToDelete.length > 0) {
      await deleteCloudinaryAssets(mediaToDelete);
    }
    await invalidateServerCache();
    return removedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'meta/seedStatus');
  }
}

export async function saveCollegeInfo(info: CollegeInfo): Promise<CloudinaryCleanupResult> {
  const path = 'collegeInfo/main';
  try {
    const ref = doc(db, 'collegeInfo', 'main');
    const existingSnap = await getDoc(ref).catch(() => null);
    const prevUrls = existingSnap?.exists()
      ? collectMediaUrls(existingSnap.data() as Record<string, unknown>)
      : [];
    const { id: _id, updatedAt: _u, ...rest } = info;
    await setDoc(
      ref,
      stripUndefined({
        ...rest,
        updatedAt: serverTimestamp(),
      })
    );
    clearCachedPortalData(false);
    const cleanup = await cleanupReplacedCloudinaryUrls(
      prevUrls,
      collectMediaUrls(rest as Record<string, unknown>)
    );
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertFaculty(
  item: FacultyMember,
  isNew: boolean
): Promise<CloudinaryCleanupResult> {
  const path = `faculty/${item.id}`;
  try {
    const ref = doc(db, 'faculty', item.id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = item;
    let prevUrls: string[] = [];
    if (isNew) {
      await setDoc(
        ref,
        stripUndefined({
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      const existingSnap = await getDoc(ref);
      prevUrls = existingSnap.exists()
        ? collectMediaUrls(existingSnap.data() as Record<string, unknown>)
        : [];
      const existingCreatedAt = existingSnap.exists()
        ? existingSnap.data()?.createdAt ?? serverTimestamp()
        : serverTimestamp();
      await setDoc(
        ref,
        stripUndefined({
          ...rest,
          createdAt: existingCreatedAt,
          updatedAt: serverTimestamp(),
        })
      );
    }
    clearCachedPortalData(false);
    const cleanup = !isNew
      ? await cleanupReplacedCloudinaryUrls(prevUrls, collectMediaUrls(rest as Record<string, unknown>))
      : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateFacultyDisplayOrders(
  updates: { id: string; displayOrder: number }[]
): Promise<void> {
  if (updates.length === 0) return;
  const path = `faculty/${updates[0].id}`;
  try {
    const batch = writeBatch(db);
    updates.forEach(({ id, displayOrder }) => {
      batch.update(doc(db, 'faculty', id), {
        displayOrder: Math.min(1000, Math.max(0, Math.round(displayOrder))),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    clearCachedPortalData(false);
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFaculty(id: string): Promise<CloudinaryCleanupResult> {
  const path = `faculty/${id}`;
  try {
    const ref = doc(db, 'faculty', id);
    const snap = await getDoc(ref).catch(() => null);
    const mediaUrls = snap?.exists()
      ? collectMediaUrls(snap.data() as Record<string, unknown>)
      : [];
    await deleteDoc(ref);
    clearCachedPortalData(false);
    const cleanup =
      mediaUrls.length > 0 ? await deleteCloudinaryAssets(mediaUrls) : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertAcademicResult(
  item: AcademicResult,
  isNew: boolean
): Promise<CloudinaryCleanupResult> {
  const path = `academicResults/${item.id}`;
  try {
    const ref = doc(db, 'academicResults', item.id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = item;
    const existingSnap = !isNew ? await getDoc(ref) : null;
    const prevUrls = existingSnap?.exists()
      ? collectMediaUrls(existingSnap.data() as Record<string, unknown>)
      : [];
    await setDoc(
      ref,
      stripUndefined({
        ...rest,
        createdAt: existingSnap?.exists() ? existingSnap.data()?.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    clearCachedPortalData(false);
    const cleanup = !isNew
      ? await cleanupReplacedCloudinaryUrls(prevUrls, collectMediaUrls(rest as Record<string, unknown>))
      : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteAcademicResult(id: string): Promise<CloudinaryCleanupResult> {
  const path = `academicResults/${id}`;
  try {
    const ref = doc(db, 'academicResults', id);
    const snap = await getDoc(ref).catch(() => null);
    const mediaUrls = snap?.exists()
      ? collectMediaUrls(snap.data() as Record<string, unknown>)
      : [];
    await deleteDoc(ref);
    clearCachedPortalData(false);
    const cleanup =
      mediaUrls.length > 0 ? await deleteCloudinaryAssets(mediaUrls) : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertEvent(
  item: CollegeEvent,
  isNew: boolean
): Promise<CloudinaryCleanupResult> {
  const path = `events/${item.id}`;
  try {
    const ref = doc(db, 'events', item.id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = item;
    const existingSnap = !isNew ? await getDoc(ref) : null;
    const prevUrls = existingSnap?.exists()
      ? collectMediaUrls(existingSnap.data() as Record<string, unknown>)
      : [];
    await setDoc(
      ref,
      stripUndefined({
        ...rest,
        createdAt: existingSnap?.exists() ? existingSnap.data()?.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    clearCachedPortalData(false);
    const cleanup = !isNew
      ? await cleanupReplacedCloudinaryUrls(prevUrls, collectMediaUrls(rest as Record<string, unknown>))
      : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteEvent(id: string): Promise<CloudinaryCleanupResult> {
  const path = `events/${id}`;
  try {
    const ref = doc(db, 'events', id);
    const snap = await getDoc(ref).catch(() => null);
    const mediaUrls = snap?.exists()
      ? collectMediaUrls(snap.data() as Record<string, unknown>)
      : [];
    await deleteDoc(ref);
    clearCachedPortalData(false);
    const cleanup =
      mediaUrls.length > 0 ? await deleteCloudinaryAssets(mediaUrls) : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createEventCategory(cat: EventCategory): Promise<void> {
  const path = `eventCategories/${cat.id}`;
  try {
    const { id: _id, createdAt: _c, ...rest } = cat;
    await setDoc(
      doc(db, 'eventCategories', cat.id),
      stripUndefined({
        ...rest,
        createdAt: serverTimestamp(),
      })
    );
    clearCachedPortalData(false);
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteEventCategory(id: string): Promise<void> {
  const path = `eventCategories/${id}`;
  try {
    await deleteDoc(doc(db, 'eventCategories', id));
    clearCachedPortalData(false);
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertSport(
  item: SportsAchievement,
  isNew: boolean
): Promise<CloudinaryCleanupResult> {
  const path = `sports/${item.id}`;
  try {
    const ref = doc(db, 'sports', item.id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = item;
    const existingSnap = !isNew ? await getDoc(ref) : null;
    const prevUrls = existingSnap?.exists()
      ? collectMediaUrls(existingSnap.data() as Record<string, unknown>)
      : [];
    await setDoc(
      ref,
      stripUndefined({
        ...rest,
        createdAt: existingSnap?.exists() ? existingSnap.data()?.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    clearCachedPortalData(false);
    const cleanup = !isNew
      ? await cleanupReplacedCloudinaryUrls(prevUrls, collectMediaUrls(rest as Record<string, unknown>))
      : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteSport(id: string): Promise<CloudinaryCleanupResult> {
  const path = `sports/${id}`;
  try {
    const ref = doc(db, 'sports', id);
    const snap = await getDoc(ref).catch(() => null);
    const mediaUrls = snap?.exists()
      ? collectMediaUrls(snap.data() as Record<string, unknown>)
      : [];
    await deleteDoc(ref);
    clearCachedPortalData(false);
    const cleanup =
      mediaUrls.length > 0 ? await deleteCloudinaryAssets(mediaUrls) : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertStudent(
  item: StudentMemory,
  isNew: boolean
): Promise<CloudinaryCleanupResult> {
  const path = `students/${item.id}`;
  try {
    const ref = doc(db, 'students', item.id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = item;
    const existingSnap = !isNew ? await getDoc(ref) : null;
    const prevUrls = existingSnap?.exists()
      ? collectMediaUrls(existingSnap.data() as Record<string, unknown>)
      : [];
    await setDoc(
      ref,
      stripUndefined({
        ...rest,
        createdAt: existingSnap?.exists() ? existingSnap.data()?.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    clearCachedPortalData(false);
    const cleanup = !isNew
      ? await cleanupReplacedCloudinaryUrls(prevUrls, collectMediaUrls(rest as Record<string, unknown>))
      : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteStudent(id: string): Promise<CloudinaryCleanupResult> {
  const path = `students/${id}`;
  try {
    const ref = doc(db, 'students', id);
    const snap = await getDoc(ref).catch(() => null);
    const mediaUrls = snap?.exists()
      ? collectMediaUrls(snap.data() as Record<string, unknown>)
      : [];
    await deleteDoc(ref);
    clearCachedPortalData(false);
    const cleanup =
      mediaUrls.length > 0 ? await deleteCloudinaryAssets(mediaUrls) : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertTimeline(item: TimelineMilestone, isNew: boolean): Promise<void> {
  const path = `timeline/${item.id}`;
  try {
    const ref = doc(db, 'timeline', item.id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = item;
    const existingSnap = !isNew ? await getDoc(ref) : null;
    await setDoc(
      ref,
      stripUndefined({
        ...rest,
        createdAt: existingSnap?.exists() ? existingSnap.data()?.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    clearCachedPortalData(false);
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteTimeline(id: string): Promise<void> {
  const path = `timeline/${id}`;
  try {
    await deleteDoc(doc(db, 'timeline', id));
    clearCachedPortalData(false);
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listAdmins(): Promise<AdminUser[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() } as AdminUser));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertAdminRole(admin: AdminUser): Promise<void> {
  const path = `admins/${admin.uid}`;
  try {
    await setDoc(doc(db, 'admins', admin.uid), {
      email: admin.email,
      role: admin.role,
      displayName: admin.displayName,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAdminRole(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertVideo(
  item: CollegeVideo,
  isNew: boolean
): Promise<CloudinaryCleanupResult> {
  const path = `videos/${item.id}`;
  try {
    const ref = doc(db, 'videos', item.id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = item;
    const existingSnap = !isNew ? await getDoc(ref) : null;
    const prevUrls = existingSnap?.exists()
      ? collectMediaUrls(existingSnap.data() as Record<string, unknown>)
      : [];
    await setDoc(
      ref,
      stripUndefined({
        ...rest,
        createdAt: existingSnap?.exists() ? existingSnap.data()?.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    clearCachedPortalData(false);
    const cleanup = !isNew
      ? await cleanupReplacedCloudinaryUrls(prevUrls, collectMediaUrls(rest as Record<string, unknown>))
      : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteVideo(id: string): Promise<CloudinaryCleanupResult> {
  const path = `videos/${id}`;
  try {
    const ref = doc(db, 'videos', id);
    const snap = await getDoc(ref).catch(() => null);
    const mediaUrls = snap?.exists()
      ? collectMediaUrls(snap.data() as Record<string, unknown>)
      : [];
    await deleteDoc(ref);
    clearCachedPortalData(false);
    const cleanup =
      mediaUrls.length > 0 ? await deleteCloudinaryAssets(mediaUrls) : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertDrawing(
  item: DrawingItem,
  isNew: boolean
): Promise<CloudinaryCleanupResult> {
  const path = `drawings/${item.id}`;
  try {
    const ref = doc(db, 'drawings', item.id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = item;
    const existingSnap = !isNew ? await getDoc(ref) : null;
    const prevUrls = existingSnap?.exists()
      ? collectMediaUrls(existingSnap.data() as Record<string, unknown>)
      : [];
    await setDoc(
      ref,
      stripUndefined({
        ...rest,
        createdAt: existingSnap?.exists() ? existingSnap.data()?.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    clearCachedPortalData(false);
    const cleanup = !isNew
      ? await cleanupReplacedCloudinaryUrls(prevUrls, collectMediaUrls(rest as Record<string, unknown>))
      : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteDrawing(id: string): Promise<CloudinaryCleanupResult> {
  const path = `drawings/${id}`;
  try {
    const ref = doc(db, 'drawings', id);
    const snap = await getDoc(ref).catch(() => null);
    const mediaUrls = snap?.exists()
      ? collectMediaUrls(snap.data() as Record<string, unknown>)
      : [];
    await deleteDoc(ref);
    clearCachedPortalData(false);
    const cleanup =
      mediaUrls.length > 0 ? await deleteCloudinaryAssets(mediaUrls) : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertAchievement(
  item: AchievementPhoto,
  isNew: boolean
): Promise<CloudinaryCleanupResult> {
  const path = `achievements/${item.id}`;
  try {
    const ref = doc(db, 'achievements', item.id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = item;
    const existingSnap = !isNew ? await getDoc(ref) : null;
    const prevUrls = existingSnap?.exists()
      ? collectMediaUrls(existingSnap.data() as Record<string, unknown>)
      : [];
    await setDoc(
      ref,
      stripUndefined({
        ...rest,
        createdAt: existingSnap?.exists() ? existingSnap.data()?.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    clearCachedPortalData(false);
    const cleanup = !isNew
      ? await cleanupReplacedCloudinaryUrls(prevUrls, collectMediaUrls(rest as Record<string, unknown>))
      : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteAchievement(id: string): Promise<CloudinaryCleanupResult> {
  const path = `achievements/${id}`;
  try {
    const ref = doc(db, 'achievements', id);
    const snap = await getDoc(ref).catch(() => null);
    const mediaUrls = snap?.exists()
      ? collectMediaUrls(snap.data() as Record<string, unknown>)
      : [];
    await deleteDoc(ref);
    clearCachedPortalData(false);
    const cleanup =
      mediaUrls.length > 0 ? await deleteCloudinaryAssets(mediaUrls) : EMPTY_CLEANUP;
    await invalidateServerCache();
    return cleanup;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface MediaUploadOptions {
  onProgress?: (percent: number) => void;
  onRegisterCancel?: (cancel: () => void) => void;
  maxDimension?: number;
  stallTimeoutMs?: number;
}

function uploadWithXhr(
  url: string,
  formData: FormData,
  label: 'image' | 'video',
  options?: MediaUploadOptions
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    const timeoutMs = label === 'video' ? 180_000 : 45_000;

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      fn();
    };

    const timer = window.setTimeout(() => {
      xhr.abort();
      finish(() =>
        reject(new Error(`Cloudinary ${label} upload timed out. Check your internet connection and try again.`))
      );
    }, timeoutMs);

    options?.onRegisterCancel?.(() => {
      xhr.abort();
      finish(() => reject(new Error('Upload was canceled.')));
    });

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        options?.onProgress?.(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        let cloudinaryMsg = '';
        try {
          const parsed = JSON.parse(xhr.responseText) as { error?: { message?: string } };
          cloudinaryMsg = parsed.error?.message?.trim() ?? '';
        } catch {
          /* ignore non-JSON error body */
        }
        finish(() =>
          reject(
            new Error(
              cloudinaryMsg
                ? `Cloudinary ${label} upload failed (${xhr.status}): ${cloudinaryMsg}`
                : label === 'video'
                  ? `Video upload failed (HTTP ${xhr.status}). Check Cloudinary configuration and video size limits.`
                  : `Cloudinary image upload failed (HTTP ${xhr.status}). Check Cloudinary configuration and try again.`
            )
          )
        );
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText) as { secure_url?: string };
        if (!data.secure_url) {
          finish(() => reject(new Error(`Cloudinary ${label} response did not include secure_url.`)));
          return;
        }
        options?.onProgress?.(100);
        finish(() => resolve(data.secure_url!));
      } catch {
        finish(() => reject(new Error('Invalid response received from Cloudinary.')));
      }
    };

    xhr.onerror = () => {
      finish(() => reject(new Error(`Network error during Cloudinary ${label} upload.`)));
    };

    xhr.onabort = () => {
      finish(() => reject(new Error('Upload was canceled.')));
    };

    xhr.open('POST', url);
    xhr.send(formData);
  });
}

export async function uploadToCloudinary(
  file: File,
  cloudName: string,
  uploadPreset: string,
  options?: MediaUploadOptions
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', 'ghs_school/images');
  return uploadWithXhr(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    formData,
    'image',
    options
  );
}

function sanitizeStorageFilename(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9._-]+/g, '_').slice(0, 80) || 'file';
}

function uploadBlobResumable(
  path: string,
  file: File | Blob,
  contentType: string,
  stallTimeoutMs: number,
  options?: MediaUploadOptions
): Promise<string> {
  return new Promise((resolve, reject) => {
    const ref = storageRef(storage, path);
    const task = uploadBytesResumable(ref, file, {
      contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    });

    let settled = false;
    let lastTransferred = -1;
    let stallTimer: number | null = null;

    const clearStallTimer = () => {
      if (stallTimer !== null) {
        window.clearTimeout(stallTimer);
        stallTimer = null;
      }
    };

    const armStallTimer = () => {
      clearStallTimer();
      stallTimer = window.setTimeout(() => {
        if (settled) return;
        task.cancel();
        settled = true;
        reject(
          new Error(
            'Upload timed out with no progress. Verify Firebase Storage is enabled in Firebase Console (fresh-vim-zv85f -> Build -> Storage -> Get Started) and check your internet connection.'
          )
        );
      }, stallTimeoutMs);
    };

    options?.onRegisterCancel?.(() => {
      if (settled) return;
      clearStallTimer();
      task.cancel();
      settled = true;
      reject(new Error('Upload was canceled.'));
    });

    armStallTimer();

    task.on(
      'state_changed',
      (snapshot) => {
        if (settled) return;
        if (snapshot.bytesTransferred > lastTransferred) {
          lastTransferred = snapshot.bytesTransferred;
          armStallTimer();
        }
        if (snapshot.totalBytes > 0) {
          const pct = Math.min(
            99,
            Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          );
          options?.onProgress?.(pct);
        }
      },
      (err) => {
        if (settled) return;
        clearStallTimer();
        settled = true;
        reject(err);
      },
      () => {
        if (settled) return;
        clearStallTimer();
        getDownloadURL(task.snapshot.ref)
          .then((url) => {
            if (settled) return;
            settled = true;
            options?.onProgress?.(100);
            resolve(url);
          })
          .catch((err) => {
            if (settled) return;
            settled = true;
            reject(err);
          });
      }
    );
  });
}

export async function uploadImageToFirebase(
  file: File | Blob,
  fileName = 'photo.webp',
  options?: MediaUploadOptions
): Promise<string> {
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Compressed image must be 12 MB or smaller.');
  }
  const safeName = sanitizeStorageFilename(fileName);
  const path = `portal/images/${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${safeName}`;
  return uploadBlobResumable(
    path,
    file,
    file.type || 'image/webp',
    options?.stallTimeoutMs ?? 18_000,
    options
  );
}

export async function uploadVideoToFirebase(
  file: File,
  options?: MediaUploadOptions
): Promise<string> {
  const err = validateVideoFile(file);
  if (err) throw new Error(err);
  const safeName = sanitizeStorageFilename(file.name);
  const path = `portal/videos/${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${safeName}`;
  return uploadBlobResumable(
    path,
    file,
    file.type || 'video/mp4',
    options?.stallTimeoutMs ?? 45_000,
    options
  );
}

let cachedServerCloudinaryReady: boolean | null = null;

export interface ServerCloudinaryStatusDetail {
  configured: boolean;
  missingKeys?: string[];
  reason?: string;
}

export async function checkServerCloudinaryStatusDetailed(
  forceFresh = false
): Promise<ServerCloudinaryStatusDetail> {
  if (!forceFresh && cachedServerCloudinaryReady === true) {
    return { configured: true };
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10000);
    const res = await fetch('/api/cloudinary/status', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      cachedServerCloudinaryReady = false;
      return {
        configured: false,
        reason: `Server API returned HTTP ${res.status} (check Netlify Functions logs).`,
      };
    }
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      cachedServerCloudinaryReady = false;
      return {
        configured: false,
        reason: 'API route returned HTML instead of JSON (Netlify function routing mismatch).',
      };
    }
    const data = (await res.json()) as { configured?: boolean; missingKeys?: string[] };
    const configured = Boolean(data.configured);
    cachedServerCloudinaryReady = configured;
    if (!configured && Array.isArray(data.missingKeys) && data.missingKeys.length > 0) {
      return {
        configured: false,
        missingKeys: data.missingKeys,
        reason: `Missing in server environment: ${data.missingKeys.join(', ')}`,
      };
    }
    return { configured };
  } catch (err) {
    cachedServerCloudinaryReady = false;
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      configured: false,
      reason: isAbort
        ? 'Server status check timed out after 10s.'
        : 'Could not reach /api/cloudinary/status endpoint.',
    };
  }
}

export async function checkServerCloudinaryStatus(forceFresh = false): Promise<boolean> {
  const detail = await checkServerCloudinaryStatusDetailed(forceFresh);
  return detail.configured;
}

async function uploadViaSignedCloudinary(
  file: File,
  resourceType: 'image' | 'video',
  options?: MediaUploadOptions
): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error(
      'Please sign in with the authorized school Google Admin account to upload securely.'
    );
  }

  const idToken = await currentUser.getIdToken();
  const payload = JSON.stringify({
    resourceType,
    folder: resourceType === 'video' ? 'ghs_school/videos' : 'ghs_school/images',
  });

  let signRes: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      signRes = await fetch('/api/cloudinary/sign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: payload,
      });
      if (signRes.ok || signRes.status < 500) break;
    } catch (netErr) {
      if (attempt === 1) throw netErr;
    }
    await new Promise((r) => window.setTimeout(r, 350));
  }

  if (!signRes || !signRes.ok) {
    if (!signRes || signRes.status === 404 || signRes.status === 502 || signRes.status === 503) {
      cachedServerCloudinaryReady = null;
    }
    let errMsg = `Server upload signing failed (${signRes?.status ?? 'network'}).`;
    if (signRes) {
      try {
        const errData = (await signRes.json()) as { error?: string; missingKeys?: string[] };
        if (errData.error) {
          errMsg = errData.error;
        } else if (Array.isArray(errData.missingKeys) && errData.missingKeys.length > 0) {
          errMsg = `Missing in server environment: ${errData.missingKeys.join(', ')}`;
        }
      } catch {
        /* ignore non-JSON body */
      }
    }
    throw new Error(errMsg);
  }

  const contentType = signRes.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    cachedServerCloudinaryReady = false;
    throw new Error(
      'Upload signing endpoint (/api/cloudinary/sign) returned HTML instead of JSON. Redeploy latest Netlify Functions.'
    );
  }

  const signed = (await signRes.json()) as {
    cloudName?: string;
    apiKey?: string;
    timestamp?: number;
    folder?: string;
    signature?: string;
  };
  if (!signed.cloudName || !signed.apiKey || !signed.signature || !signed.timestamp) {
    throw new Error('Server upload signature response was incomplete.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signed.apiKey);
  formData.append('timestamp', String(signed.timestamp));
  formData.append('folder', signed.folder ?? (resourceType === 'video' ? 'ghs_school/videos' : 'ghs_school/images'));
  formData.append('signature', signed.signature);

  return uploadWithXhr(
    `https://api.cloudinary.com/v1_1/${signed.cloudName}/${resourceType}/upload`,
    formData,
    resourceType,
    options
  );
}

let cachedStorageBucketExists: boolean | null = null;

export async function checkFirebaseStorageBucket(forceFresh = false): Promise<boolean | null> {
  if (!forceFresh && cachedStorageBucketExists !== null) {
    return cachedStorageBucketExists;
  }
  const bucket = storage.app.options.storageBucket;
  if (!bucket) {
    cachedStorageBucketExists = false;
    return false;
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`https://firebasestorage.googleapis.com/v0/b/${bucket}/o`, {
      method: 'GET',
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    // 404 means the bucket itself has not been enabled yet in Firebase Console.
    // 401/403/200 means the bucket exists (rules/auth control access).
    if (res.status === 404) {
      cachedStorageBucketExists = false;
      return false;
    }
    cachedStorageBucketExists = true;
    return true;
  } catch {
    return null;
  }
}

export async function uploadPortalImage(
  file: File,
  cloudName?: string,
  uploadPreset?: string,
  options?: MediaUploadOptions
): Promise<string> {
  const hasCloudinary = Boolean(cloudName?.trim() && uploadPreset?.trim());
  if (!auth.currentUser && !hasCloudinary) {
    throw new Error(
      'Please sign in with the authorized school Google Admin account to upload photos securely.'
    );
  }

  const fileErr = validateImageFile(file);
  if (fileErr) {
    throw new Error(fileErr);
  }

  // Prefer secure server-signed Cloudinary upload (API secret stays on server)
  const serverDetail = auth.currentUser
    ? await checkServerCloudinaryStatusDetailed(false)
    : { configured: false };
  const serverReady = serverDetail.configured;

  if (!serverReady && auth.currentUser && !hasCloudinary) {
    const bucketReady = await checkFirebaseStorageBucket();
    if (bucketReady === false) {
      const reasonSuffix = serverDetail.reason ? ` (${serverDetail.reason})` : '';
      throw new Error(
        `Upload setup required${reasonSuffix}. Verify CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY & CLOUDINARY_API_SECRET are configured on the server/Netlify and redeploy.`
      );
    }
  }

  // Compress camera shots (5-12 MB -> ~150 KB crisp WebP) for super-fast mobile uploads
  options?.onProgress?.(4);
  const optimized = await compressImageForUpload(file, {
    maxDimension: options?.maxDimension ?? 1600,
    quality: 0.82,
  });
  options?.onProgress?.(10);

  if (serverReady && auth.currentUser) {
    return uploadViaSignedCloudinary(optimized, 'image', options);
  }

  // Use unsigned Cloudinary directly if configured in School Info and Firebase Storage isn't enabled
  if (hasCloudinary && (!auth.currentUser || cachedStorageBucketExists === false)) {
    return uploadToCloudinary(optimized, cloudName!.trim(), uploadPreset!.trim(), options);
  }

  if (auth.currentUser) {
    try {
      return await uploadImageToFirebase(optimized, optimized.name, options);
    } catch (fbErr) {
      if (hasCloudinary) {
        return uploadToCloudinary(optimized, cloudName!.trim(), uploadPreset!.trim(), options);
      }
      throw new Error(formatStorageErrorMessage(fbErr));
    }
  }
  return uploadToCloudinary(optimized, cloudName!.trim(), uploadPreset!.trim(), options);
}

export async function uploadPortalVideo(
  file: File,
  cloudName?: string,
  uploadPreset?: string,
  options?: MediaUploadOptions
): Promise<string> {
  const hasCloudinary = Boolean(cloudName?.trim() && uploadPreset?.trim());
  if (!auth.currentUser && !hasCloudinary) {
    throw new Error(
      'Please sign in with the authorized school Google Admin account to upload videos securely.'
    );
  }

  const fileErr = validateVideoFile(file);
  if (fileErr) {
    throw new Error(fileErr);
  }

  const serverDetail = auth.currentUser
    ? await checkServerCloudinaryStatusDetailed(false)
    : { configured: false };
  const serverReady = serverDetail.configured;

  if (!serverReady && auth.currentUser && !hasCloudinary) {
    const bucketReady = await checkFirebaseStorageBucket();
    if (bucketReady === false) {
      const reasonSuffix = serverDetail.reason ? ` (${serverDetail.reason})` : '';
      throw new Error(
        `Upload setup required${reasonSuffix}. Verify CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY & CLOUDINARY_API_SECRET on the server/Netlify (and redeploy), or enable Firebase Storage.`
      );
    }
  }

  options?.onProgress?.(2);
  if (serverReady && auth.currentUser) {
    return uploadViaSignedCloudinary(file, 'video', options);
  }

  if (hasCloudinary && (!auth.currentUser || cachedStorageBucketExists === false)) {
    return uploadVideoToCloudinary(file, cloudName!.trim(), uploadPreset!.trim(), options);
  }

  if (auth.currentUser) {
    try {
      return await uploadVideoToFirebase(file, options);
    } catch (fbErr) {
      if (hasCloudinary) {
        return uploadVideoToCloudinary(file, cloudName!.trim(), uploadPreset!.trim(), options);
      }
      throw new Error(formatStorageErrorMessage(fbErr));
    }
  }
  return uploadVideoToCloudinary(file, cloudName!.trim(), uploadPreset!.trim(), options);
}

export async function uploadVideoToCloudinary(
  file: File,
  cloudName: string,
  uploadPreset: string,
  options?: MediaUploadOptions
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', 'ghs_school/videos');
  return uploadWithXhr(
    `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`,
    formData,
    'video',
    options
  );
}


