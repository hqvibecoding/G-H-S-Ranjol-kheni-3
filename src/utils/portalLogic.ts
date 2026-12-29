import type {
  AcademicResult,
  AchievementPhoto,
  CollegeEvent,
  CollegeInfo,
  CollegeVideo,
  DrawingItem,
  FacultyMember,
  SportsAchievement,
  StoryQuoteFont,
  StudentMemory,
  TeachingLevel,
  TimelineCategory,
  TimelineMilestone,
} from '../types/portal';

export const FACULTY_PAGE_SIZE = 6;

export const STAFF_ROLES = ['HR', 'High School', 'Clerk', 'Peon', 'Cooking Staff'] as const;
export type StaffRoleOption = (typeof STAFF_ROLES)[number];

export const TEACHER_SUBJECTS = [
  'Kannada',
  'English',
  'Hindi',
  'Mathematics',
  'Science',
  'Social Science',
] as const;
export type TeacherSubjectOption = (typeof TEACHER_SUBJECTS)[number];

export const TEACHING_LEVELS: TeachingLevel[] = [
  'Primary',
  'Middle School',
  'High School',
  'Science',
  'Commerce',
  'Arts',
  'HR',
  'Clerk',
  'Peon',
  'Cooking Staff',
];

export function normalizeStaffRole(level: TeachingLevel | undefined): StaffRoleOption {
  if (level === 'HR') return 'HR';
  if (level === 'Clerk') return 'Clerk';
  if (level === 'Peon') return 'Peon';
  if (level === 'Cooking Staff') return 'Cooking Staff';
  return 'High School';
}

export function isTeacherRole(level: TeachingLevel | undefined): boolean {
  return normalizeStaffRole(level) === 'High School';
}

export function isPresetTeacherSubject(subject: string | undefined): boolean {
  const normalized = (subject ?? '').trim().toLowerCase();
  if (!normalized) return false;
  return TEACHER_SUBJECTS.some((item) => item.toLowerCase() === normalized);
}

export function isSpecialStaffRole(
  level: TeachingLevel | undefined
): level is 'HR' | 'Clerk' | 'Peon' | 'Cooking Staff' {
  return (
    level === 'HR' ||
    level === 'Clerk' ||
    level === 'Peon' ||
    level === 'Cooking Staff'
  );
}

export function getStaffRoleBadgeLabel(
  level: 'HR' | 'Clerk' | 'Peon' | 'Cooking Staff'
): string {
  if (level === 'Cooking Staff') return 'Cooking';
  return level;
}

export function getStaffRoleSortRank(level: TeachingLevel | undefined): number {
  const role = normalizeStaffRole(level);
  switch (role) {
    case 'HR':
      return 0;
    case 'High School':
      return 1;
    case 'Clerk':
      return 2;
    case 'Peon':
      return 3;
    case 'Cooking Staff':
      return 4;
  }
}

export function sortFacultyByRoleOrder(faculty: FacultyMember[]): FacultyMember[] {
  return [...faculty].sort((a, b) => {
    const orderDiff = (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
    if (orderDiff !== 0) return orderDiff;
    const rankDiff = getStaffRoleSortRank(a.teachingLevel) - getStaffRoleSortRank(b.teachingLevel);
    if (rankDiff !== 0) return rankDiff;
    return a.fullName.localeCompare(b.fullName);
  });
}

export function isAdminRouteRequested(hash: string, search: string): boolean {
  const normalizedHash = hash.trim().toLowerCase();
  if (normalizedHash === '#admin' || normalizedHash === '#/admin') {
    return true;
  }
  if (search) {
    try {
      const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
      if (params.has('admin')) return true;
    } catch {
      /* ignore malformed query string */
    }
  }
  return false;
}

export const DEFAULT_EVENT_CATEGORIES = [
  'Independence Day',
  'Republic Day',
  'Annual Day',
  'Cultural Events',
  'Farewell',
  'Other College Events',
];

export const SPORT_OPTIONS = [
  'Athletics',
  'Chess',
  'Cricket',
  'Badminton',
  'Basketball',
  'Football',
  'Volleyball',
  'Table Tennis',
  'Swimming',
  'Kabaddi',
];

export const TIMELINE_CATEGORIES: TimelineCategory[] = [
  'Establishment',
  'Academic',
  'Infrastructure',
  'Cultural',
  'Milestone',
];

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function isSafeMediaUrl(raw: string | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/') || trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'drive.google.com') {
      const fileMatch = url.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
      const id = fileMatch?.[1] || url.searchParams.get('id');
      if (id && /^[a-zA-Z0-9_-]{10,}$/.test(id)) {
        return `https://lh3.googleusercontent.com/d/${id}=w1600`;
      }
    }
  } catch {
    // Keep non-URL drafts (e.g., partial typing or relative /src/ paths) untouched
  }
  return trimmed;
}

export interface CloudinaryTransformOptions {
  width?: number;
  height?: number;
  crop?: 'limit' | 'fill' | 'thumb';
  gravity?: 'auto' | 'face';
}

/**
 * Adds automatic WebP/AVIF + smart quality + responsive width transforms
 * strictly for Cloudinary image delivery URLs (never modifies HD download links).
 */
export function optimizeCloudinaryUrl(
  rawUrl: string | undefined,
  options: CloudinaryTransformOptions = {}
): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed.includes('res.cloudinary.com/') || !trimmed.includes('/image/upload/')) {
    return trimmed;
  }
  const marker = '/image/upload/';
  const idx = trimmed.indexOf(marker);
  if (idx === -1) return trimmed;
  const prefix = trimmed.slice(0, idx + marker.length);
  const rest = trimmed.slice(idx + marker.length);
  // Skip if URL already contains an explicit transform segment (e.g., f_auto, w_, q_, c_)
  const firstSegment = rest.split('/')[0] ?? '';
  if (
    firstSegment &&
    !firstSegment.startsWith('v') &&
    /(?:^|,)(?:f_|q_|w_|h_|c_|g_|dpr_)/.test(firstSegment)
  ) {
    return trimmed;
  }
  const parts = ['f_auto', 'q_auto'];
  if (options.width && options.width > 0) {
    parts.push(`w_${Math.round(options.width)}`);
  }
  if (options.height && options.height > 0) {
    parts.push(`h_${Math.round(options.height)}`);
  }
  if (options.crop) {
    parts.push(`c_${options.crop}`);
  } else if (options.width) {
    parts.push('c_limit');
  }
  if (options.gravity) {
    parts.push(`g_${options.gravity}`);
  }
  return `${prefix}${parts.join(',')}/${rest}`;
}

/**
 * Generates a responsive Cloudinary srcset so low-end phones download compact
 * mobile-sized WebP/AVIF assets instead of full desktop widths.
 */
export function buildCloudinarySrcSet(
  rawUrl: string | undefined,
  widths: number[],
  options: Omit<CloudinaryTransformOptions, 'width'> = {}
): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed.includes('res.cloudinary.com/') || !trimmed.includes('/image/upload/')) {
    return undefined;
  }
  const uniqueWidths = Array.from(
    new Set(widths.map((w) => Math.round(w)).filter((w) => Number.isFinite(w) && w > 0))
  ).sort((a, b) => a - b);
  if (uniqueWidths.length < 2) return undefined;
  const entries = uniqueWidths.map(
    (width) => `${optimizeCloudinaryUrl(trimmed, { ...options, width })} ${width}w`
  );
  // If optimizeCloudinaryUrl returned identical URLs (e.g. already transformed), omit srcSet
  const first = entries[0]?.split(' ')[0];
  const last = entries[entries.length - 1]?.split(' ')[0];
  if (!first || first === last) return undefined;
  return entries.join(', ');
}

export function getHeroImages(
  info: Pick<CollegeInfo, 'heroImageUrl' | 'heroImages'>,
  fallbackUrl: string
): string[] {
  const fromList = Array.isArray(info.heroImages)
    ? info.heroImages.map((u) => u.trim()).filter((u) => isSafeMediaUrl(u))
    : [];
  if (fromList.length > 0) return fromList;
  if (info.heroImageUrl && isSafeMediaUrl(info.heroImageUrl)) {
    return [info.heroImageUrl.trim()];
  }
  return [fallbackUrl];
}

export function getNextHeroIndex(current: number, total: number): number {
  if (total <= 1) return 0;
  return (Math.max(0, current) + 1) % total;
}

export type ParsedVideoSource =
  | { kind: 'youtube'; embedUrl: string; thumbnailUrl?: string }
  | { kind: 'vimeo'; embedUrl: string }
  | { kind: 'direct'; srcUrl: string }
  | { kind: 'invalid' };

export function parseVideoSource(rawUrl: string | undefined): ParsedVideoSource {
  if (!rawUrl || !isSafeMediaUrl(rawUrl)) return { kind: 'invalid' };
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/')) {
    return { kind: 'direct', srcUrl: trimmed };
  }
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname.startsWith('/embed/')) {
        const id = url.pathname.split('/embed/')[1]?.split('/')[0];
        if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
          return {
            kind: 'youtube',
            embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
            thumbnailUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
          };
        }
      }
      if (url.pathname.startsWith('/shorts/')) {
        const id = url.pathname.split('/shorts/')[1]?.split('/')[0];
        if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
          return {
            kind: 'youtube',
            embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
            thumbnailUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
          };
        }
      }
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return {
          kind: 'youtube',
          embedUrl: `https://www.youtube-nocookie.com/embed/${v}?rel=0&modestbranding=1`,
          thumbnailUrl: `https://img.youtube.com/vi/${v}/hqdefault.jpg`,
        };
      }
      return { kind: 'invalid' };
    }

    if (host === 'youtu.be') {
      const id = url.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          kind: 'youtube',
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
          thumbnailUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
        };
      }
      return { kind: 'invalid' };
    }

    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = url.pathname.match(/\/(?:video\/)?(\d{5,15})/);
      if (match) {
        return {
          kind: 'vimeo',
          embedUrl: `https://player.vimeo.com/video/${match[1]}`,
        };
      }
      return { kind: 'invalid' };
    }

    return { kind: 'direct', srcUrl: trimmed };
  } catch {
    return { kind: 'invalid' };
  }
}

/**
 * Automatically derives a crisp JPEG frame thumbnail from any Cloudinary video upload URL
 * so uploaded videos always display a frame from the video itself without manual poster uploads.
 */
export function deriveCloudinaryVideoThumbnail(rawUrl: string | undefined): string | undefined {
  if (!rawUrl || !isSafeMediaUrl(rawUrl)) return undefined;
  try {
    const url = new URL(rawUrl.trim());
    if (url.hostname.toLowerCase() !== 'res.cloudinary.com') return undefined;
    const marker = '/video/upload/';
    const idx = url.pathname.indexOf(marker);
    if (idx === -1) return undefined;

    const prefix = url.pathname.slice(0, idx + marker.length);
    const rest = url.pathname.slice(idx + marker.length).replace(/^\/+/, '');
    if (!rest) return undefined;

    const segments = rest.split('/').filter(Boolean);
    const versionIdx = segments.findIndex((seg) => /^v\d+$/.test(seg));
    let assetSegments: string[];
    if (versionIdx >= 0) {
      assetSegments = segments.slice(versionIdx);
    } else {
      let startIdx = 0;
      while (
        startIdx < segments.length - 1 &&
        /(?:^|,)(?:f_|q_|w_|h_|c_|g_|so_|dpr_)/.test(segments[startIdx])
      ) {
        startIdx += 1;
      }
      assetSegments = segments.slice(startIdx);
    }
    if (assetSegments.length === 0) return undefined;

    const lastIdx = assetSegments.length - 1;
    assetSegments[lastIdx] = `${assetSegments[lastIdx].replace(/\.[a-z0-9]+$/i, '')}.jpg`;

    return `${url.origin}${prefix}f_jpg,q_auto,w_960,c_limit/${assetSegments.join('/')}`;
  } catch {
    return undefined;
  }
}

/**
 * Resolves the poster thumbnail for a video, automatically deriving the video's own
 * frame thumbnail for uploaded videos when no separate poster URL is needed.
 */
export function resolveVideoThumbnailUrl(
  video: Pick<CollegeVideo, 'videoUrl' | 'thumbnailUrl'>
): string | undefined {
  const parsed = parseVideoSource(video.videoUrl);
  if (parsed.kind === 'direct') {
    const derived = deriveCloudinaryVideoThumbnail(parsed.srcUrl);
    if (derived) return derived;
  }
  const explicit = (video.thumbnailUrl ?? '').trim();
  if (explicit && isSafeMediaUrl(explicit)) {
    return explicit;
  }
  if (parsed.kind === 'youtube') {
    return parsed.thumbnailUrl;
  }
  return undefined;
}

export function sortResultBannersDescending(results: AcademicResult[]): AcademicResult[] {
  return [...results].sort((a, b) => {
    if (Boolean(a.isCurrent) !== Boolean(b.isCurrent)) {
      return a.isCurrent ? -1 : 1;
    }
    return b.academicYear.localeCompare(a.academicYear);
  });
}

export function getFeaturedResultBanner(results: AcademicResult[]): AcademicResult | null {
  if (results.length === 0) return null;
  const sorted = sortResultBannersDescending(results);
  return sorted.find((r) => r.isCurrent) ?? sorted[0] ?? null;
}

export function getOrderedResultBanners(results: AcademicResult[]): AcademicResult[] {
  return sortResultBannersDescending(results);
}

export function getNextResultBannerIndex(current: number, total: number): number {
  if (total <= 1) return 0;
  return (Math.max(0, current) + 1) % total;
}

export function getPrevResultBannerIndex(current: number, total: number): number {
  if (total <= 1) return 0;
  return (Math.max(0, current) - 1 + total) % total;
}

export function sortDrawings(drawings: DrawingItem[]): DrawingItem[] {
  return [...drawings].sort((a, b) =>
    a.displayOrder !== b.displayOrder
      ? a.displayOrder - b.displayOrder
      : b.year.localeCompare(a.year)
  );
}

export function filterDrawingsByType(
  drawings: DrawingItem[],
  filter: 'all' | 'image' | 'video'
): DrawingItem[] {
  const ordered = sortDrawings(drawings);
  if (filter === 'all') return ordered;
  return ordered.filter((item) => item.mediaType === filter);
}

export function sortAchievements(achievements: AchievementPhoto[]): AchievementPhoto[] {
  return [...achievements].sort((a, b) =>
    a.displayOrder !== b.displayOrder
      ? a.displayOrder - b.displayOrder
      : b.year.localeCompare(a.year)
  );
}

export interface ResultDescriptionPreview {
  firstLine: string;
  hasExtraLines: boolean;
  fullText: string;
}

export function getResultDescriptionPreview(rawText?: string | null): ResultDescriptionPreview {
  const fullText = (rawText ?? '').trim();
  if (!fullText) {
    return { firstLine: '', hasExtraLines: false, fullText: '' };
  }
  const nonEmptyLines = fullText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const firstLine = nonEmptyLines[0] ?? '';
  return {
    firstLine,
    hasExtraLines: nonEmptyLines.length > 1,
    fullText,
  };
}

export function sortVideos(videos: CollegeVideo[]): CollegeVideo[] {
  return [...videos].sort((a, b) =>
    a.displayOrder !== b.displayOrder
      ? a.displayOrder - b.displayOrder
      : b.year.localeCompare(a.year)
  );
}

export type ConcreteStoryQuoteFont = Exclude<StoryQuoteFont, 'auto'>;

export const STORY_QUOTE_FONTS: StoryQuoteFont[] = [
  'auto',
  'editorial-serif',
  'handwritten-script',
  'modern-bold',
  'classic-italic',
  'minimal-mono',
];

const CONCRETE_STORY_FONTS: ConcreteStoryQuoteFont[] = [
  'editorial-serif',
  'handwritten-script',
  'modern-bold',
  'classic-italic',
  'minimal-mono',
];

export const STORY_FONT_META: Record<
  StoryQuoteFont,
  {
    label: string;
    sample: string;
    fontClass: string;
    className: string;
  }
> = {
  auto: {
    label: 'Auto Rotate',
    sample: 'Each story gets a distinct font automatically',
    fontClass: 'font-sans',
    className: 'italic font-medium text-base',
  },
  'editorial-serif': {
    label: 'Editorial Serif',
    sample: 'Timeless elegance in every word.',
    fontClass: 'story-font-editorial-serif',
    className: 'italic font-medium tracking-[-0.01em] text-[1.65rem] sm:text-4xl lg:text-[2.75rem] leading-snug',
  },
  'handwritten-script': {
    label: 'Handwritten Script',
    sample: 'Memories straight from the heart.',
    fontClass: 'story-font-handwritten-script',
    className: 'font-semibold tracking-[0.01em] text-[2.25rem] sm:text-5xl lg:text-[3.5rem] leading-[1.15]',
  },
  'modern-bold': {
    label: 'Modern Bold',
    sample: 'DREAM BIG. BUILD BOLDLY.',
    fontClass: 'story-font-modern-bold',
    className: 'font-bold tracking-[-0.025em] text-[1.6rem] sm:text-4xl lg:text-[2.65rem] leading-tight',
  },
  'classic-italic': {
    label: 'Classic Italic',
    sample: 'Quiet wisdom endures across years.',
    fontClass: 'story-font-classic-italic',
    className: 'italic font-semibold tracking-[0.01em] text-[1.85rem] sm:text-[2.75rem] lg:text-[3.2rem] leading-snug',
  },
  'minimal-mono': {
    label: 'Minimal Typewriter',
    sample: 'stay curious // stay kind.',
    fontClass: 'story-font-minimal-mono',
    className: 'font-medium tracking-[-0.02em] text-[1.18rem] sm:text-[1.75rem] lg:text-[2rem] leading-relaxed',
  },
};

export function resolveStoryQuoteFont(
  style: StoryQuoteFont | undefined,
  index = 0
): ConcreteStoryQuoteFont {
  if (style && style !== 'auto' && CONCRETE_STORY_FONTS.includes(style)) {
    return style;
  }
  const safeIdx = Math.abs(Math.floor(index));
  return CONCRETE_STORY_FONTS[safeIdx % CONCRETE_STORY_FONTS.length];
}

export function getFacultyAlignment(index: number): 'left' | 'right' {
  return index % 2 === 0 ? 'left' : 'right';
}

export function getPaginatedFaculty(
  facultyList: FacultyMember[],
  visibleCount: number
): {
  visible: FacultyMember[];
  hasMore: boolean;
  remainingCount: number;
  nextIncrement: number;
} {
  const sorted = sortFacultyByRoleOrder(facultyList);
  const clampedCount = Math.max(0, Math.min(visibleCount, sorted.length));
  const visible = sorted.slice(0, clampedCount);
  const remainingCount = Math.max(0, sorted.length - clampedCount);
  const nextIncrement = Math.min(FACULTY_PAGE_SIZE, remainingCount);
  return {
    visible,
    hasMore: remainingCount > 0,
    remainingCount,
    nextIncrement,
  };
}

export function filterEventsByCategory(
  events: CollegeEvent[],
  category: string
): CollegeEvent[] {
  if (!category || category === 'All') {
    return events;
  }
  return events.filter((ev) => ev.category === category);
}

export function getNextLightboxIndex(current: number, total: number): number {
  if (total <= 0) return 0;
  return (current + 1) % total;
}

export function getPrevLightboxIndex(current: number, total: number): number {
  if (total <= 0) return 0;
  return (current - 1 + total) % total;
}

export function getNextStoryIndex(current: number, total: number): number | null {
  if (total <= 0) return null;
  if (current + 1 >= total) return null;
  return current + 1;
}

export function getPrevStoryIndex(current: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, current - 1);
}

export function getCurrentAcademicResult(results: AcademicResult[]): AcademicResult | null {
  if (results.length === 0) return null;
  const markedCurrent = results.find((r) => r.isCurrent);
  if (markedCurrent) return markedCurrent;
  return [...results].sort((a, b) => b.academicYear.localeCompare(a.academicYear))[0];
}

export function sortAcademicResultsChronological(results: AcademicResult[]): AcademicResult[] {
  return [...results].sort((a, b) => a.academicYear.localeCompare(b.academicYear));
}

export function getBatchYears(students: StudentMemory[]): string[] {
  const years = Array.from(new Set(students.map((s) => s.batchYear)));
  return years.sort((a, b) => b.localeCompare(a));
}

export function filterStudentsByBatch(
  students: StudentMemory[],
  batchYear: string
): StudentMemory[] {
  const consented = students.filter((s) => s.consentConfirmed);
  if (!batchYear || batchYear === 'All') return consented;
  return consented.filter((s) => s.batchYear === batchYear);
}

export function sortTimelineChronological(milestones: TimelineMilestone[]): TimelineMilestone[] {
  return [...milestones].sort((a, b) => a.sortYear - b.sortYear);
}

export function getSportRankOrder(rank: string): number {
  const normalized = (rank ?? '').trim().toLowerCase();
  const explicitMatch = normalized.match(/(?:^|\b|#)(\d+)(?:st|nd|rd|th)?\b/);
  if (explicitMatch) {
    const parsed = parseInt(explicitMatch[1], 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  if (normalized.includes('champion') || normalized.includes('gold') || normalized.includes('winner')) {
    return 1;
  }
  if (normalized.includes('runner') || normalized.includes('silver')) {
    return 2;
  }
  if (normalized.includes('bronze')) {
    return 3;
  }
  return 99;
}

export function sortSportsByLeaderboard(sports: SportsAchievement[]): SportsAchievement[] {
  return sports
    .map((item, idx) => ({ item, idx, order: getSportRankOrder(item.rank) }))
    .sort((a, b) => (a.order !== b.order ? a.order - b.order : a.idx - b.idx))
    .map((entry) => entry.item);
}

export function slugifyId(prefix: string, label: string): string {
  const clean = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${clean || 'item'}_${rand}`;
}

export function validateStringRange(
  value: string | undefined,
  fieldLabel: string,
  min: number,
  max: number
): string | null {
  const trimmed = (value ?? '').trim();
  if (trimmed.length < min) {
    return `${fieldLabel} must be at least ${min} characters.`;
  }
  if (trimmed.length > max) {
    return `${fieldLabel} must be at most ${max} characters.`;
  }
  return null;
}

export function validateFacultyInput(input: Partial<FacultyMember>): string | null {
  return (
    validateStringRange(input.fullName, 'Full name', 2, 100) ||
    validateStringRange(input.subject, 'Subject', 2, 100) ||
    validateStringRange(input.department, 'Department', 2, 100) ||
    (!input.teachingLevel || !TEACHING_LEVELS.includes(input.teachingLevel)
      ? 'Please select a valid role (HR, High School, Clerk, Peon, or Cooking Staff).'
      : null) ||
    validateStringRange(input.shortIntro, 'Description', 1, 50000) ||
    validateStringRange(input.qualifications, 'Qualifications', 2, 300) ||
    (typeof input.experienceYears !== 'number' ||
    Number.isNaN(input.experienceYears) ||
    input.experienceYears < 0 ||
    input.experienceYears > 70
      ? 'Experience years must be between 0 and 70.'
      : null) ||
    ((input.photoUrl ?? '').length > 1024 ? 'Photo URL exceeds 1024 characters.' : null) ||
    ((input.achievements ?? '').length > 1000
      ? 'Achievements summary must be at most 1000 characters.'
      : null) ||
    ((input.verifiedDetails ?? '').length > 800
      ? 'Verified details must be at most 800 characters.'
      : null) ||
    ((input.achievementPhotos ?? []).length > 6
      ? 'At most 6 achievement/certificate photos are allowed.'
      : null) ||
    ((input.achievementPhotos ?? []).some((u) => (u ?? '').length > 1024)
      ? 'One of the certificate photo URLs exceeds 1024 characters.'
      : null) ||
    ((input.degreesAndCerts ?? []).length > 10
      ? 'At most 10 degrees/certifications are allowed.'
      : null) ||
    ((input.degreesAndCerts ?? []).some((d) => (d ?? '').length > 1024)
      ? 'One of the degree entries exceeds 1024 characters.'
      : null) ||
    (input.displayOrder !== undefined &&
    (typeof input.displayOrder !== 'number' ||
      Number.isNaN(input.displayOrder) ||
      input.displayOrder < 0 ||
      input.displayOrder > 1000)
      ? 'Display order must be between 0 and 1000.'
      : null)
  );
}

export function validateAcademicInput(input: Partial<AcademicResult>): string | null {
  const checkPct = (val: unknown, label: string) => {
    if (typeof val !== 'number' || Number.isNaN(val) || val < 0 || val > 100) {
      return `${label} must be between 0 and 100.`;
    }
    return null;
  };
  return (
    validateStringRange(input.academicYear, 'Academic year', 4, 20) ||
    checkPct(input.overallPassPercentage, 'Overall pass percentage') ||
    checkPct(input.sciencePassPercentage, 'Science pass percentage') ||
    checkPct(input.commercePassPercentage, 'Commerce pass percentage') ||
    checkPct(input.artsPassPercentage, 'Arts pass percentage') ||
    (typeof input.distinctionCount !== 'number' ||
    Number.isNaN(input.distinctionCount) ||
    input.distinctionCount < 0 ||
    input.distinctionCount > 5000
      ? 'Distinction count must be between 0 and 5000.'
      : null) ||
    validateStringRange(input.topScoreSummary, 'Top score summary', 4, 300) ||
    validateStringRange(input.achievementsNote, 'Achievements note', 4, 600) ||
    ((input.bannerImageUrl ?? '').length > 1024
      ? 'Result banner image URL exceeds 1024 characters.'
      : null) ||
    ((input.shortDescription ?? '').length > 600
      ? 'Short description must be at most 600 characters.'
      : null)
  );
}

export function validateEventInput(input: Partial<CollegeEvent>): string | null {
  return (
    validateStringRange(input.title, 'Event title', 2, 140) ||
    validateStringRange(input.category, 'Category', 2, 60) ||
    validateStringRange(input.eventDate, 'Event date', 4, 40) ||
    validateStringRange(input.description, 'Description', 5, 600) ||
    ((input.coverImageUrl ?? '').length > 1024 ? 'Cover image URL exceeds 1024 characters.' : null)
  );
}

export function validateSportInput(input: Partial<SportsAchievement>): string | null {
  const validLevels = ['District', 'State', 'National', 'Inter-Collegiate'];
  return (
    validateStringRange(input.category, 'Sport category', 2, 60) ||
    validateStringRange(input.playerName, 'Player name', 2, 100) ||
    validateStringRange(input.competitionName, 'Competition name', 2, 140) ||
    (!input.level || !validLevels.includes(input.level) ? 'Select a valid competition level.' : null) ||
    validateStringRange(input.rank, 'Rank / medal', 1, 60) ||
    validateStringRange(input.year, 'Year', 4, 12) ||
    ((input.course ?? '').length > 80 ? 'Course / class must be at most 80 characters.' : null) ||
    validateStringRange(input.verifiedDetails, 'Verified details', 4, 500)
  );
}

export function validateVideoInput(input: Partial<CollegeVideo>): string | null {
  const parsed = parseVideoSource(input.videoUrl);
  return (
    validateStringRange(input.title, 'Video title', 2, 140) ||
    validateStringRange(input.eventName, 'Event name', 2, 100) ||
    validateStringRange(input.videoUrl, 'Uploaded video', 5, 1024) ||
    (parsed.kind === 'invalid'
      ? 'Please upload a valid MP4/WebM video from your gallery first.'
      : null) ||
    ((input.thumbnailUrl ?? '').length > 1024
      ? 'Thumbnail URL exceeds 1024 characters.'
      : null) ||
    ((input.description ?? '').length > 600
      ? 'Short description must be at most 600 characters.'
      : null) ||
    validateStringRange(input.year, 'Year', 4, 20) ||
    (typeof input.displayOrder !== 'number' ||
    Number.isNaN(input.displayOrder) ||
    input.displayOrder < 0 ||
    input.displayOrder > 1000
      ? 'Display order must be between 0 and 1000.'
      : null)
  );
}

export function validateDrawingInput(input: Partial<DrawingItem>): string | null {
  const validType = input.mediaType === 'image' || input.mediaType === 'video';
  return (
    validateStringRange(input.title, 'Drawing title', 2, 140) ||
    (!validType ? 'Choose Photo or Video for the drawing item.' : null) ||
    validateStringRange(input.mediaUrl, input.mediaType === 'video' ? 'Uploaded video' : 'Drawing photo', 5, 1024) ||
    (!isSafeMediaUrl(input.mediaUrl)
      ? 'Please upload a valid drawing photo or video from your gallery.'
      : null) ||
    ((input.thumbnailUrl ?? '').length > 1024 ? 'Thumbnail URL exceeds 1024 characters.' : null) ||
    ((input.artistName ?? '').length > 100 ? 'Student/Artist name must be at most 100 characters.' : null) ||
    ((input.medium ?? '').length > 80 ? 'Class/Medium must be at most 80 characters.' : null) ||
    ((input.description ?? '').length > 600 ? 'Short description must be at most 600 characters.' : null) ||
    validateStringRange(input.year, 'Year', 4, 20) ||
    (typeof input.displayOrder !== 'number' ||
    Number.isNaN(input.displayOrder) ||
    input.displayOrder < 0 ||
    input.displayOrder > 1000
      ? 'Display order must be between 0 and 1000.'
      : null)
  );
}

export function validateAchievementInput(input: Partial<AchievementPhoto>): string | null {
  return (
    validateStringRange(input.title, 'Achievement title', 2, 140) ||
    validateStringRange(input.photoUrl, 'Achievement photo', 5, 1024) ||
    (!isSafeMediaUrl(input.photoUrl)
      ? 'Please upload a valid achievement photo.'
      : null) ||
    ((input.description ?? '').length > 600 ? 'Short description must be at most 600 characters.' : null) ||
    validateStringRange(input.year, 'Year', 4, 20) ||
    (typeof input.displayOrder !== 'number' ||
    Number.isNaN(input.displayOrder) ||
    input.displayOrder < 0 ||
    input.displayOrder > 1000
      ? 'Display order must be between 0 and 1000.'
      : null)
  );
}

export function validateStudentInput(input: Partial<StudentMemory>): string | null {
  return (
    validateStringRange(input.fullName, 'Student name', 2, 100) ||
    validateStringRange(input.batchYear, 'Batch year', 4, 12) ||
    validateStringRange(input.stream, 'Academic stream', 2, 60) ||
    validateStringRange(input.motivationalMessage, 'Motivational message', 5, 500) ||
    (input.quoteFontStyle !== undefined && !STORY_QUOTE_FONTS.includes(input.quoteFontStyle)
      ? 'Please select a valid quote font style.'
      : null) ||
    (input.consentConfirmed !== true
      ? 'Student publication permission must be confirmed before publishing.'
      : null)
  );
}

export function validateTimelineInput(input: Partial<TimelineMilestone>): string | null {
  return (
    validateStringRange(input.year, 'Milestone year label', 4, 20) ||
    validateStringRange(input.title, 'Milestone title', 2, 140) ||
    (!input.category || !TIMELINE_CATEGORIES.includes(input.category)
      ? 'Select a valid milestone category.'
      : null) ||
    validateStringRange(input.description, 'Description', 5, 600) ||
    (typeof input.sortYear !== 'number' ||
    Number.isNaN(input.sortYear) ||
    input.sortYear < 1800 ||
    input.sortYear > 2100
      ? 'Sort year must be between 1800 and 2100.'
      : null)
  );
}

export function validateCollegeInfoInput(input: Partial<CollegeInfo>): string | null {
  return (
    validateStringRange(input.name, 'College name', 2, 120) ||
    validateStringRange(input.shortName, 'Short name', 2, 40) ||
    validateStringRange(input.tagline, 'Tagline', 4, 240) ||
    (typeof input.establishedYear !== 'number' ||
    Number.isNaN(input.establishedYear) ||
    input.establishedYear < 1800 ||
    input.establishedYear > 2100
      ? 'Established year must be between 1800 and 2100.'
      : null) ||
    validateStringRange(input.about, 'About college', 10, 1500) ||
    validateStringRange(input.address, 'Address', 5, 300) ||
    validateStringRange(input.email, 'Email', 5, 120) ||
    validateStringRange(input.phone, 'Phone', 5, 40)
  );
}

export interface StorageErrorLike {
  code?: string;
  message?: string;
}

export function formatStorageErrorMessage(
  error: unknown,
  fallbackBucket = 'fresh-vim-zv85f'
): string {
  const err = (error ?? {}) as StorageErrorLike;
  const code = typeof err.code === 'string' ? err.code : '';
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const lower = `${code} ${msg}`.toLowerCase();

  if (lower.includes('storage/unauthorized') || lower.includes('403')) {
    return `Firebase Storage permission denied. In Firebase Console (${fallbackBucket} -> Storage -> Rules), allow authenticated admin uploads, or configure Cloudinary in School Info.`;
  }
  if (lower.includes('storage/bucket-not-found') || lower.includes('404')) {
    return `Firebase Storage is not enabled yet. Open Firebase Console (${fallbackBucket} -> Build -> Storage -> Get Started), or configure Cloudinary in School Info.`;
  }
  if (lower.includes('storage/quota-exceeded')) {
    return 'Firebase Storage quota exceeded. Upgrade plan or configure free Cloudinary upload in School Info.';
  }
  if (lower.includes('storage/retry-limit-exceeded') || lower.includes('network')) {
    return 'Network error while uploading to Firebase Storage. Please check your internet connection and try again.';
  }
  if (lower.includes('storage/canceled')) {
    return 'Upload was canceled.';
  }
  if (lower.includes('storage/object-not-found')) {
    return 'Uploaded file could not be found in Firebase Storage.';
  }
  if (lower.includes('storage/invalid-argument') || lower.includes('storage/invalid-format')) {
    return 'Unsupported file format. Choose a valid JPG/PNG/WebP image or MP4/WebM video.';
  }
  if (lower.includes('timed out')) {
    return msg;
  }
  if (msg.trim()) {
    return `Firebase Storage upload failed (${msg}). Enable Storage in Firebase Console (${fallbackBucket}) or configure Cloudinary in School Info.`;
  }
  return `Firebase Storage upload failed. Enable Storage in Firebase Console (${fallbackBucket}) or configure Cloudinary in School Info.`;
}

export function formatPortalErrorMessage(
  error: unknown,
  authorizedAdminLabel?: string,
  currentHostname?: string
): string {
  const adminTarget = authorizedAdminLabel?.trim() || 'the authorized school Google Admin account';
  const raw = error instanceof Error ? error.message : String(error ?? 'Operation failed.');

  // Parse structured JSON errors thrown by handleFirestoreError
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as {
        error?: string;
        operationType?: string;
        path?: string | null;
        authInfo?: { email?: string | null; emailVerified?: boolean | null };
      };
      const inner = (parsed.error ?? '').toLowerCase();
      const email = parsed.authInfo?.email ?? null;
      const op = parsed.operationType ?? 'change';

      if (inner.includes('permission') || inner.includes('insufficient')) {
        if (!email) {
          return `Please sign in with ${adminTarget} before you can ${op} data in Firestore.`;
        }
        if (parsed.authInfo?.emailVerified === false) {
          return `Your Google account (${email}) email is not verified. Please sign in with ${adminTarget}.`;
        }
        if (authorizedAdminLabel && email !== authorizedAdminLabel) {
          return `Signed in as ${email}, which is not authorized to modify Firestore. Please switch to ${adminTarget}.`;
        }
        if (authorizedAdminLabel && email === authorizedAdminLabel && (op === 'create' || op === 'update' || op === 'write')) {
          return `Firestore rules rejected saving ${parsed.path ?? 'this record'}. Check field limits or publish the latest firestore.rules in Firebase Console.`;
        }
        if (!authorizedAdminLabel) {
          return `Signed in as ${email}, which is not authorized to modify Firestore. Please sign in with ${adminTarget}.`;
        }
        return `Firestore permission denied while trying to ${op} ${parsed.path ?? 'data'}. Please refresh and sign in again.`;
      }

      if (inner.includes('unavailable') || inner.includes('offline') || inner.includes('network')) {
        return 'Cannot reach Cloud Firestore right now. Check your internet connection and try again.';
      }

      if (inner.includes('not-found')) {
        return `Record not found in Firestore (${parsed.path ?? 'item'}). Refresh the page to sync.`;
      }

      if (parsed.error) {
        return parsed.error;
      }
    } catch {
      // Fall through to plain message handling
    }
  }

  const lower = raw.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return `Please sign in with ${adminTarget} to save, upload, or delete in Firestore.`;
  }
  if (lower.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completing.';
  }
  if (lower.includes('auth/popup-blocked')) {
    return 'Sign-in popup was blocked by the browser. Please allow popups and try again.';
  }
  if (lower.includes('auth/unauthorized-domain')) {
    const hostLabel = currentHostname?.trim() || 'this app domain';
    return `Domain not authorized for Google Sign-In (${hostLabel}). Add it in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  return raw;
}

export function countSampleRecords(data: {
  faculty: { isSample?: boolean }[];
  academicResults: { isSample?: boolean }[];
  events: { isSample?: boolean }[];
  sports: { isSample?: boolean }[];
  videos: { isSample?: boolean }[];
  drawings?: { isSample?: boolean }[];
  achievements?: { isSample?: boolean }[];
  students: { isSample?: boolean }[];
  timeline: { isSample?: boolean }[];
}): number {
  const count = (arr?: { isSample?: boolean }[]) =>
    (arr ?? []).reduce((acc, item) => acc + (item.isSample ? 1 : 0), 0);
  return (
    count(data.faculty) +
    count(data.academicResults) +
    count(data.events) +
    count(data.sports) +
    count(data.videos) +
    count(data.drawings) +
    count(data.achievements) +
    count(data.students) +
    count(data.timeline)
  );
}

export function getFacultyRoleMembers(
  faculty: FacultyMember[],
  role: TeachingLevel | undefined
): FacultyMember[] {
  const targetRole = normalizeStaffRole(role);
  return sortFacultyByRoleOrder(faculty).filter(
    (member) => normalizeStaffRole(member.teachingLevel) === targetRole
  );
}

export function formatOrdinalPosition(position: number): string {
  const n = Math.max(1, Math.round(position));
  const mod100 = n % 100;
  let suffix = 'th';
  if (mod100 < 11 || mod100 > 13) {
    if (n % 10 === 1) suffix = 'st';
    else if (n % 10 === 2) suffix = 'nd';
    else if (n % 10 === 3) suffix = 'rd';
  }
  return `#${n} (${n}${suffix})`;
}

export interface FacultyOrderUpdate {
  id: string;
  displayOrder: number;
}

/**
 * Places `targetMember` at `desiredPosition` (1-indexed) inside the unified staff ranking
 * (HR, Teacher, Clerk, Peon, Cooking Staff together) and returns only existing records whose displayOrder changes.
 */
export function computeFacultyOrderUpdates(
  allFaculty: FacultyMember[],
  targetMember: Pick<FacultyMember, 'id' | 'teachingLevel'>,
  desiredPosition: number
): { targetDisplayOrder: number; peerUpdates: FacultyOrderUpdate[] } {
  const peers = sortFacultyByRoleOrder(allFaculty).filter((m) => m.id !== targetMember.id);
  const clampedPos = Math.min(peers.length + 1, Math.max(1, Math.round(desiredPosition || peers.length + 1)));
  const ordered = [
    ...peers.slice(0, clampedPos - 1),
    { id: targetMember.id, displayOrder: clampedPos },
    ...peers.slice(clampedPos - 1),
  ];

  const existingOrderById = new Map<string, number>();
  peers.forEach((m) => existingOrderById.set(m.id, m.displayOrder));

  const peerUpdates: FacultyOrderUpdate[] = [];
  ordered.forEach((item, idx) => {
    const nextOrder = idx + 1;
    if (item.id === targetMember.id) return;
    if (existingOrderById.get(item.id) !== nextOrder) {
      peerUpdates.push({ id: item.id, displayOrder: nextOrder });
    }
  });

  return { targetDisplayOrder: clampedPos, peerUpdates };
}

/**
 * Moves `draggedId` to `targetId`'s position inside the unified staff ranking
 * (allows moving HR, Teacher, Clerk, Peon, and Cooking Staff freely relative to each other).
 */
export function reorderFacultyWithinRole(
  allFaculty: FacultyMember[],
  draggedId: string,
  targetId: string
): FacultyOrderUpdate[] {
  if (!draggedId || !targetId || draggedId === targetId) return [];

  const ordered = sortFacultyByRoleOrder(allFaculty);
  const fromIdx = ordered.findIndex((m) => m.id === draggedId);
  const toIdx = ordered.findIndex((m) => m.id === targetId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return [];

  const next = [...ordered];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);

  const updates: FacultyOrderUpdate[] = [];
  next.forEach((member, idx) => {
    const nextOrder = idx + 1;
    if (member.displayOrder !== nextOrder) {
      updates.push({ id: member.id, displayOrder: nextOrder });
    }
  });
  return updates;
}

/**
 * Moves a faculty member one slot up or down inside the unified staff ranking.
 */
export function moveFacultyStepWithinRole(
  allFaculty: FacultyMember[],
  memberId: string,
  direction: 'up' | 'down'
): FacultyOrderUpdate[] {
  const ordered = sortFacultyByRoleOrder(allFaculty);
  const idx = ordered.findIndex((m) => m.id === memberId);
  if (idx === -1) return [];
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= ordered.length) return [];
  return reorderFacultyWithinRole(allFaculty, memberId, ordered[targetIdx].id);
}

/**
 * Extracts a canonical `${resourceType}:${publicId}` key for managed Cloudinary URLs
 * so a video URL and its derived `.jpg` frame thumbnail are recognized as the same asset.
 */
export function getManagedCloudinaryAssetKey(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') return null;

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length < 4) return null;
    const [, resourceType, deliveryType, ...rest] = segments;
    if ((resourceType !== 'image' && resourceType !== 'video') || deliveryType !== 'upload') {
      return null;
    }

    let idx = 0;
    const versionIdx = rest.findIndex((seg) => /^v\d+$/.test(seg));
    if (versionIdx >= 0) {
      idx = versionIdx + 1;
    } else {
      while (
        idx < rest.length - 1 &&
        /(?:^|,)(?:f_|q_|w_|h_|c_|g_|so_|dpr_|fl_|e_|ar_)/.test(rest[idx])
      ) {
        idx += 1;
      }
    }

    const joined = rest.slice(idx).join('/');
    if (!joined.startsWith('ghs_school/images/') && !joined.startsWith('ghs_school/videos/')) {
      return null;
    }

    const withoutExt = joined.replace(/\.[a-zA-Z0-9]{2,5}$/, '');
    return `${resourceType}:${withoutExt}`;
  } catch {
    return null;
  }
}

/**
 * Computes which previously saved Cloudinary URLs are genuinely orphaned after a record update,
 * ensuring derived URLs sharing the same publicId as a retained asset are never deleted.
 */
export function filterReplacedCloudinaryUrls(
  previousUrls: string[],
  nextUrls: string[]
): string[] {
  const nextUrlSet = new Set(nextUrls.map((u) => u.trim()).filter(Boolean));
  const nextKeySet = new Set(
    nextUrls.map((u) => getManagedCloudinaryAssetKey(u)).filter((k): k is string => Boolean(k))
  );

  const removed: string[] = [];
  const seenKeys = new Set<string>();

  for (const raw of previousUrls) {
    const trimmed = raw.trim();
    if (!trimmed || nextUrlSet.has(trimmed)) continue;
    const assetKey = getManagedCloudinaryAssetKey(trimmed);
    if (assetKey) {
      if (nextKeySet.has(assetKey) || seenKeys.has(assetKey)) continue;
      seenKeys.add(assetKey);
    }
    removed.push(trimmed);
  }

  return removed;
}

/**
 * Checks whether a media URL (or another URL for the same managed Cloudinary asset) is referenced
 * anywhere in the saved portal records before deleting unsaved assets from Cloudinary.
 */
export function isUrlReferencedInPortal(
  rawUrl: string,
  data: {
    collegeInfo?: { heroImageUrl?: string; heroImages?: string[] };
    faculty?: { photoUrl?: string; achievementPhotos?: string[] }[];
    academicResults?: { bannerImageUrl?: string }[];
    events?: { coverImageUrl?: string; galleryImages?: string[] }[];
    sports?: { playerPhotoUrl?: string; awardPhotoUrl?: string }[];
    videos?: { videoUrl?: string; thumbnailUrl?: string }[];
    drawings?: { mediaUrl?: string; thumbnailUrl?: string }[];
    achievements?: { photoUrl?: string }[];
    students?: { photoUrl?: string }[];
  }
): boolean {
  const target = rawUrl.trim();
  if (!target) return false;
  const targetKey = getManagedCloudinaryAssetKey(target);
  const matches = (val?: string) => {
    if (typeof val !== 'string') return false;
    const clean = val.trim();
    if (!clean) return false;
    if (clean === target) return true;
    return Boolean(targetKey && getManagedCloudinaryAssetKey(clean) === targetKey);
  };
  const listMatches = (arr?: string[]) => Array.isArray(arr) && arr.some(matches);

  if (data.collegeInfo) {
    if (matches(data.collegeInfo.heroImageUrl) || listMatches(data.collegeInfo.heroImages)) {
      return true;
    }
  }
  if (data.faculty?.some((f) => matches(f.photoUrl) || listMatches(f.achievementPhotos))) {
    return true;
  }
  if (data.academicResults?.some((r) => matches(r.bannerImageUrl))) {
    return true;
  }
  if (data.events?.some((e) => matches(e.coverImageUrl) || listMatches(e.galleryImages))) {
    return true;
  }
  if (data.sports?.some((s) => matches(s.playerPhotoUrl) || matches(s.awardPhotoUrl))) {
    return true;
  }
  if (data.videos?.some((v) => matches(v.videoUrl) || matches(v.thumbnailUrl))) {
    return true;
  }
  if (data.drawings?.some((d) => matches(d.mediaUrl) || matches(d.thumbnailUrl))) {
    return true;
  }
  if (data.achievements?.some((a) => matches(a.photoUrl))) {
    return true;
  }
  if (data.students?.some((st) => matches(st.photoUrl))) {
    return true;
  }
  return false;
}




