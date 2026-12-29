import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FACULTY_PAGE_SIZE,
  filterEventsByCategory,
  filterStudentsByBatch,
  getBatchYears,
  getCurrentAcademicResult,
  getFacultyAlignment,
  getNextLightboxIndex,
  getPaginatedFaculty,
  getPrevLightboxIndex,
  slugifyId,
  sortSportsByLeaderboard,
  sortTimelineChronological,
  validateAcademicInput,
  validateFacultyInput,
  validateStudentInput,
} from './portalLogic';
import type {
  AcademicResult,
  CollegeEvent,
  FacultyMember,
  SportsAchievement,
  StudentMemory,
  TimelineMilestone,
} from '../types/portal';

const mockFaculty = (n: number): FacultyMember[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `f_${i + 1}`,
    fullName: `Faculty Member ${i + 1}`,
    subject: 'Physics',
    department: 'Natural Sciences',
    teachingLevel: 'Science',
    shortIntro: 'Dedicated educator inspiring critical inquiry across cohorts.',
    qualifications: 'M.Sc., B.Ed.',
    degreesAndCerts: ['M.Sc. Physics'],
    experienceYears: 10 + i,
    displayOrder: i + 1,
    isSample: true,
  }));

test('faculty alternating alignment alternates left on even index and right on odd index', () => {
  assert.equal(getFacultyAlignment(0), 'left');
  assert.equal(getFacultyAlignment(1), 'right');
  assert.equal(getFacultyAlignment(2), 'left');
  assert.equal(getFacultyAlignment(3), 'right');
});

test('faculty pagination displays 6 initially and reveals next 6 without duplicates', () => {
  const list = mockFaculty(14);
  const page1 = getPaginatedFaculty(list, FACULTY_PAGE_SIZE);
  assert.equal(page1.visible.length, 6);
  assert.equal(page1.hasMore, true);
  assert.equal(page1.remainingCount, 8);
  assert.equal(page1.nextIncrement, 6);

  const page2 = getPaginatedFaculty(list, FACULTY_PAGE_SIZE * 2);
  assert.equal(page2.visible.length, 12);
  assert.equal(page2.hasMore, true);
  assert.equal(page2.remainingCount, 2);
  assert.equal(page2.nextIncrement, 2);

  const page3 = getPaginatedFaculty(list, FACULTY_PAGE_SIZE * 3);
  assert.equal(page3.visible.length, 14);
  assert.equal(page3.hasMore, false);
  assert.equal(new Set(page3.visible.map((f) => f.id)).size, 14);
});

test('lightbox navigation wraps cleanly forwards and backwards', () => {
  assert.equal(getNextLightboxIndex(0, 4), 1);
  assert.equal(getNextLightboxIndex(3, 4), 0);
  assert.equal(getPrevLightboxIndex(0, 4), 3);
  assert.equal(getPrevLightboxIndex(2, 4), 1);
});

test('event filtering matches exact category or returns all', () => {
  const events: CollegeEvent[] = [
    {
      id: 'e1',
      title: 'Annual Convocation',
      category: 'Annual Day',
      eventDate: '2026-02-15',
      description: 'Annual celebration',
      galleryImages: [],
      isSample: true,
    },
    {
      id: 'e2',
      title: 'Flag Hoisting',
      category: 'Independence Day',
      eventDate: '2025-08-15',
      description: 'Independence Day assembly',
      galleryImages: [],
      isSample: true,
    },
  ];
  assert.equal(filterEventsByCategory(events, 'All').length, 2);
  assert.equal(filterEventsByCategory(events, 'Annual Day').length, 1);
  assert.equal(filterEventsByCategory(events, 'Farewell').length, 0);
});

test('student memory filters enforce consentConfirmed and batch year grouping', () => {
  const students: StudentMemory[] = [
    {
      id: 's1',
      fullName: 'Aarav',
      batchYear: '2026',
      stream: 'Science',
      motivationalMessage: 'Keep building with curiosity.',
      consentConfirmed: true,
      isSample: true,
    },
    {
      id: 's2',
      fullName: 'Private Student',
      batchYear: '2026',
      stream: 'Arts',
      motivationalMessage: 'Should not appear publicly.',
      consentConfirmed: false,
      isSample: true,
    },
    {
      id: 's3',
      fullName: 'Meera',
      batchYear: '2025',
      stream: 'Commerce',
      motivationalMessage: 'Lead with kindness.',
      consentConfirmed: true,
      isSample: true,
    },
  ];
  assert.deepEqual(getBatchYears(students), ['2026', '2025']);
  assert.equal(filterStudentsByBatch(students, 'All').length, 2);
  assert.equal(filterStudentsByBatch(students, '2026').length, 1);
  assert.equal(filterStudentsByBatch(students, '2026')[0].fullName, 'Aarav');
});

test('academic current result and timeline sorting behave deterministically', () => {
  const results: AcademicResult[] = [
    {
      id: 'r1',
      academicYear: '2024-2025',
      overallPassPercentage: 97.4,
      sciencePassPercentage: 98.2,
      commercePassPercentage: 97.0,
      artsPassPercentage: 96.5,
      distinctionCount: 142,
      topScoreSummary: '98.8% aggregate',
      achievementsNote: 'District merit scholars',
      isCurrent: false,
      isSample: true,
    },
    {
      id: 'r2',
      academicYear: '2025-2026',
      overallPassPercentage: 98.6,
      sciencePassPercentage: 99.1,
      commercePassPercentage: 98.4,
      artsPassPercentage: 98.0,
      distinctionCount: 168,
      topScoreSummary: '99.2% aggregate',
      achievementsNote: 'Top regional distinction rate',
      isCurrent: true,
      isSample: true,
    },
  ];
  assert.equal(getCurrentAcademicResult(results)?.academicYear, '2025-2026');

  const timeline: TimelineMilestone[] = [
    { id: 't2', year: '2012', title: 'Science Wing', category: 'Infrastructure', description: 'New labs', sortYear: 2012, isSample: true },
    { id: 't1', year: '1971', title: 'Founding', category: 'Establishment', description: 'Founded', sortYear: 1971, isSample: true },
  ];
  assert.deepEqual(
    sortTimelineChronological(timeline).map((m) => m.id),
    ['t1', 't2']
  );
});

test('payload validators reject out-of-bounds values and missing student consent', () => {
  assert.ok(
    validateFacultyInput({
      fullName: 'A',
      subject: 'Math',
      department: 'Math',
      teachingLevel: 'Science',
      shortIntro: 'Short intro text here.',
      qualifications: 'M.Sc.',
      experienceYears: 5,
    })
  );
  assert.equal(
    validateFacultyInput({
      fullName: 'Dr. Kavita Rao',
      subject: 'Mathematics',
      department: 'Mathematics',
      teachingLevel: 'Science',
      shortIntro: 'Dedicated mentor guiding honors calculus cohorts.',
      qualifications: 'Ph.D. Mathematics',
      experienceYears: 14,
    }),
    null
  );
  assert.equal(
    validateFacultyInput({
      fullName: 'Dr. Kavita Rao',
      subject: 'Mathematics',
      department: 'Mathematics',
      teachingLevel: 'High School',
      shortIntro: 'Experienced educator inspiring students across Karnataka. '.repeat(45),
      qualifications: 'Ph.D. Mathematics',
      experienceYears: 14,
    }),
    null
  );
  assert.ok(
    validateFacultyInput({
      fullName: 'Dr. Kavita Rao',
      subject: 'Mathematics',
      department: 'Mathematics',
      teachingLevel: 'High School',
      shortIntro: 'Dedicated educator.',
      qualifications: 'Ph.D.',
      experienceYears: 14,
      displayOrder: 1500,
    })
  );
  assert.ok(
    validateAcademicInput({
      academicYear: '2025-2026',
      overallPassPercentage: 110,
      sciencePassPercentage: 99,
      commercePassPercentage: 98,
      artsPassPercentage: 97,
      distinctionCount: 100,
      topScoreSummary: '99% top score',
      achievementsNote: 'Merit awards',
    })
  );
  assert.ok(
    validateStudentInput({
      fullName: 'Rohan Sharma',
      batchYear: '2026',
      stream: 'Science',
      motivationalMessage: 'Stay curious and kind.',
      consentConfirmed: false,
    })
  );
  assert.match(slugifyId('fac', 'Dr. Rao!'), /^fac_dr_rao_[a-z0-9]+$/);
});

test('championship leaderboard sorts 1st, 2nd, 3rd and rising ranks deterministically', () => {
  const entries: SportsAchievement[] = [
    {
      id: 's4',
      category: 'Athletics',
      playerName: 'Fourth',
      competitionName: 'Meet',
      level: 'State',
      rank: '4th Place',
      year: '2026',
      verifiedDetails: 'Qualified finalist',
      isSample: true,
    },
    {
      id: 's2',
      category: 'Chess',
      playerName: 'Second',
      competitionName: 'Open',
      level: 'State',
      rank: '2nd Place · Silver Medal',
      year: '2026',
      verifiedDetails: 'Silver medalist',
      isSample: true,
    },
    {
      id: 's1',
      category: 'Athletics',
      playerName: 'First',
      competitionName: 'Meet',
      level: 'State',
      rank: '1st Place · Gold Medal',
      year: '2026',
      verifiedDetails: 'Gold medalist',
      isSample: true,
    },
    {
      id: 's3',
      category: 'Cricket',
      playerName: 'Third',
      competitionName: 'Shield',
      level: 'District',
      rank: '3rd Place · Bronze Medal',
      year: '2026',
      verifiedDetails: 'Bronze medalist',
      isSample: true,
    },
  ];

  assert.deepEqual(
    sortSportsByLeaderboard(entries).map((s) => s.id),
    ['s1', 's2', 's3', 's4']
  );
});

test('story viewer advances sequentially and terminates after final story', async () => {
  const { getNextStoryIndex, getPrevStoryIndex } = await import('./portalLogic');
  assert.equal(getNextStoryIndex(0, 3), 1);
  assert.equal(getNextStoryIndex(1, 3), 2);
  assert.equal(getNextStoryIndex(2, 3), null);
  assert.equal(getNextStoryIndex(0, 0), null);
  assert.equal(getPrevStoryIndex(0, 3), 0);
  assert.equal(getPrevStoryIndex(2, 3), 1);
});

test('story quote font resolver auto-rotates across distinct styles and preserves explicit selection', async () => {
  const { resolveStoryQuoteFont, validateStudentInput } = await import('./portalLogic');
  const autoFonts = [0, 1, 2, 3, 4].map((idx) => resolveStoryQuoteFont('auto', idx));
  assert.equal(new Set(autoFonts).size, 5);
  assert.equal(resolveStoryQuoteFont(undefined, 0), autoFonts[0]);
  assert.equal(resolveStoryQuoteFont('handwritten-script', 2), 'handwritten-script');
  assert.equal(resolveStoryQuoteFont('minimal-mono', 0), 'minimal-mono');
  assert.equal(
    validateStudentInput({
      fullName: 'Ananya Verma',
      batchYear: '2026',
      stream: 'Arts',
      motivationalMessage: 'Create memories that inspire.',
      quoteFontStyle: 'modern-bold',
      consentConfirmed: true,
    }),
    null
  );
  assert.ok(
    validateStudentInput({
      fullName: 'Ananya Verma',
      batchYear: '2026',
      stream: 'Arts',
      motivationalMessage: 'Create memories that inspire.',
      quoteFontStyle: 'invalid-font' as never,
      consentConfirmed: true,
    })
  );
});

test('hero multi-image helper filters unsafe URLs and cycles cleanly', async () => {
  const { getHeroImages, getNextHeroIndex } = await import('./portalLogic');
  const images = getHeroImages(
    {
      heroImageUrl: 'https://example.com/fallback.jpg',
      heroImages: ['https://example.com/1.jpg', 'javascript:alert(1)', '/src/assets/images/hero.jpg'],
    },
    '/default.jpg'
  );
  assert.deepEqual(images, ['https://example.com/1.jpg', '/src/assets/images/hero.jpg']);
  assert.equal(getNextHeroIndex(0, 3), 1);
  assert.equal(getNextHeroIndex(2, 3), 0);
  assert.equal(getNextHeroIndex(0, 1), 0);
  assert.deepEqual(
    getHeroImages({ heroImageUrl: '', heroImages: [] }, '/default.jpg'),
    ['/default.jpg']
  );
});

test('video URL parser handles YouTube, Vimeo, direct MP4, and rejects unsafe schemes', async () => {
  const { parseVideoSource, validateVideoInput, sortResultBannersDescending } = await import(
    './portalLogic'
  );
  const yt = parseVideoSource('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
  assert.equal(yt.kind, 'youtube');
  if (yt.kind === 'youtube') {
    assert.match(yt.embedUrl, /youtube-nocookie\.com\/embed\/aqz-KE-bpKQ/);
  }
  const ytShort = parseVideoSource('https://youtu.be/LXb3EKWsInQ');
  assert.equal(ytShort.kind, 'youtube');

  const vimeo = parseVideoSource('https://vimeo.com/76979871');
  assert.equal(vimeo.kind, 'vimeo');
  if (vimeo.kind === 'vimeo') {
    assert.equal(vimeo.embedUrl, 'https://player.vimeo.com/video/76979871');
  }

  const direct = parseVideoSource('https://res.cloudinary.com/demo/video/upload/campus.mp4');
  assert.equal(direct.kind, 'direct');

  assert.equal(parseVideoSource('javascript:alert(1)').kind, 'invalid');
  assert.equal(parseVideoSource('data:text/html,<script>alert(1)</script>').kind, 'invalid');

  assert.equal(
    validateVideoInput({
      title: 'Annual Day Film',
      eventName: 'Annual Day',
      videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      year: '2026',
      displayOrder: 1,
    }),
    null
  );
  assert.ok(
    validateVideoInput({
      title: 'Bad Video',
      eventName: 'Annual Day',
      videoUrl: 'javascript:void(0)',
      year: '2026',
      displayOrder: 1,
    })
  );

  const banners: AcademicResult[] = [
    {
      id: 'r1',
      academicYear: '2022-2023',
      overallPassPercentage: 95,
      sciencePassPercentage: 95,
      commercePassPercentage: 95,
      artsPassPercentage: 95,
      distinctionCount: 100,
      topScoreSummary: '98% top',
      achievementsNote: 'Good',
      isCurrent: false,
      isSample: true,
    },
    {
      id: 'r2',
      academicYear: '2025-2026',
      overallPassPercentage: 99,
      sciencePassPercentage: 99,
      commercePassPercentage: 99,
      artsPassPercentage: 99,
      distinctionCount: 180,
      topScoreSummary: '99.4% top',
      achievementsNote: 'Record year',
      isCurrent: true,
      isSample: true,
    },
  ];
  assert.deepEqual(
    sortResultBannersDescending(banners).map((b) => b.academicYear),
    ['2025-2026', '2022-2023']
  );
});

test('getFeaturedResultBanner returns current banner, else latest year, or null', async () => {
  const { getFeaturedResultBanner } = await import('./portalLogic');
  assert.equal(getFeaturedResultBanner([]), null);
  const older: AcademicResult = {
    id: 'r1',
    academicYear: '2022-2023',
    overallPassPercentage: 95,
    sciencePassPercentage: 95,
    commercePassPercentage: 95,
    artsPassPercentage: 95,
    distinctionCount: 100,
    topScoreSummary: '98% top',
    achievementsNote: 'Good',
    isCurrent: false,
    isSample: true,
  };
  const newer: AcademicResult = {
    ...older,
    id: 'r2',
    academicYear: '2025-2026',
    isCurrent: false,
  };
  assert.equal(getFeaturedResultBanner([older, newer])?.id, 'r2');
  assert.equal(
    getFeaturedResultBanner([{ ...older, isCurrent: true }, newer])?.id,
    'r1'
  );
});

test('getResultDescriptionPreview splits multi-line descriptions cleanly', async () => {
  const { getResultDescriptionPreview } = await import('./portalLogic');
  assert.deepEqual(getResultDescriptionPreview(''), {
    firstLine: '',
    hasExtraLines: false,
    fullText: '',
  });
  assert.deepEqual(getResultDescriptionPreview('Single line highlight.'), {
    firstLine: 'Single line highlight.',
    hasExtraLines: false,
    fullText: 'Single line highlight.',
  });
  assert.deepEqual(
    getResultDescriptionPreview('\n  First line!\n\nSecond line.\nThird line.  \n'),
    {
      firstLine: 'First line!',
      hasExtraLines: true,
      fullText: 'First line!\n\nSecond line.\nThird line.',
    }
  );
});

test('staff role helpers support HR, High School, Clerk, Peon, and Cooking Staff in strict order', async () => {
  const {
    STAFF_ROLES,
    normalizeStaffRole,
    isSpecialStaffRole,
    getStaffRoleBadgeLabel,
    sortFacultyByRoleOrder,
  } = await import('./portalLogic');
  assert.deepEqual([...STAFF_ROLES], ['HR', 'High School', 'Clerk', 'Peon', 'Cooking Staff']);
  assert.equal(normalizeStaffRole('HR'), 'HR');
  assert.equal(normalizeStaffRole('Clerk'), 'Clerk');
  assert.equal(normalizeStaffRole('Peon'), 'Peon');
  assert.equal(normalizeStaffRole('Cooking Staff'), 'Cooking Staff');
  assert.equal(normalizeStaffRole('High School'), 'High School');
  assert.equal(normalizeStaffRole('Primary'), 'High School');
  assert.equal(normalizeStaffRole('Middle School'), 'High School');
  assert.equal(normalizeStaffRole('Science'), 'High School');
  assert.equal(normalizeStaffRole(undefined), 'High School');
  assert.equal(isSpecialStaffRole('HR'), true);
  assert.equal(isSpecialStaffRole('Clerk'), true);
  assert.equal(isSpecialStaffRole('Peon'), true);
  assert.equal(isSpecialStaffRole('Cooking Staff'), true);
  assert.equal(isSpecialStaffRole('High School'), false);
  assert.equal(getStaffRoleBadgeLabel('HR'), 'HR');
  assert.equal(getStaffRoleBadgeLabel('Clerk'), 'Clerk');
  assert.equal(getStaffRoleBadgeLabel('Peon'), 'Peon');
  assert.equal(getStaffRoleBadgeLabel('Cooking Staff'), 'Cooking');

  const makeMember = (id: string, fullName: string, teachingLevel: any, displayOrder: number) => ({
    id,
    fullName,
    subject: 'Sub',
    department: 'Dept',
    teachingLevel,
    shortIntro: 'Short intro text here.',
    qualifications: 'M.Sc.',
    degreesAndCerts: [],
    experienceYears: 5,
    displayOrder,
    isSample: false,
  });

  const sorted = sortFacultyByRoleOrder([
    makeMember('ck1', 'Lakshmi Cook', 'Cooking Staff', 5),
    makeMember('p1', 'Ramesh Peon', 'Peon', 4),
    makeMember('c1', 'Suresh Clerk', 'Clerk', 3),
    makeMember('t2', 'B Teacher', 'High School', 2),
    makeMember('t1', 'A Teacher', 'Science', 2),
    makeMember('h1', 'Chief HR', 'HR', 1),
  ]);
  assert.deepEqual(
    sorted.map((m) => m.id),
    ['h1', 't1', 't2', 'c1', 'p1', 'ck1']
  );

  // Unified displayOrder places Clerk/Peon exactly where ranked; ties break by role hierarchy
  const paged = getPaginatedFaculty(
    [
      makeMember('p1', 'Ramesh Peon', 'Peon', 2),
      makeMember('c1', 'Suresh Clerk', 'Clerk', 1),
      makeMember('t2', 'B Teacher', 'High School', 4),
      makeMember('t1', 'A Teacher', 'Science', 3),
      makeMember('h1', 'Chief HR', 'HR', 1),
      makeMember('t3', 'C Teacher', 'High School', 5),
      makeMember('t4', 'D Teacher', 'High School', 6),
    ],
    4
  );
  assert.deepEqual(
    paged.visible.map((m) => m.id),
    ['h1', 'c1', 'p1', 't1']
  );
  assert.equal(paged.hasMore, true);
  assert.equal(paged.remainingCount, 3);
});

test('optimizeCloudinaryUrl injects f_auto,q_auto and width safely without mutating other URLs', async () => {
  const { optimizeCloudinaryUrl } = await import('./portalLogic');
  assert.equal(
    optimizeCloudinaryUrl('https://res.cloudinary.com/demo/image/upload/v123/school/hero.jpg', {
      width: 420,
      crop: 'thumb',
      gravity: 'face',
    }),
    'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_420,c_thumb,g_face/v123/school/hero.jpg'
  );
  // Already-transformed URL stays unchanged
  const existing =
    'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_800/v123/school/hero.jpg';
  assert.equal(optimizeCloudinaryUrl(existing, { width: 420 }), existing);
  // Non-Cloudinary URLs stay untouched
  const drive = 'https://lh3.googleusercontent.com/d/abc1234567890=w1600';
  assert.equal(optimizeCloudinaryUrl(drive, { width: 420 }), drive);
  assert.equal(optimizeCloudinaryUrl('/src/assets/images/hero.jpg', { width: 420 }), '/src/assets/images/hero.jpg');
});

test('buildCloudinarySrcSet produces responsive width descriptors and skips non-Cloudinary URLs', async () => {
  const { buildCloudinarySrcSet } = await import('./portalLogic');
  const srcSet = buildCloudinarySrcSet(
    'https://res.cloudinary.com/demo/image/upload/v123/school/hero.jpg',
    [360, 640, 960],
    { crop: 'limit' }
  );
  assert.equal(
    srcSet,
    'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_360,c_limit/v123/school/hero.jpg 360w, https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_640,c_limit/v123/school/hero.jpg 640w, https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_960,c_limit/v123/school/hero.jpg 960w'
  );
  assert.equal(buildCloudinarySrcSet('/src/assets/images/hero.jpg', [360, 640]), undefined);
  assert.equal(
    buildCloudinarySrcSet('https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_800/v123/school/hero.jpg', [360, 640]),
    undefined
  );
});

test('hidden admin route detection only opens for explicit #admin or ?admin parameter', async () => {
  const { isAdminRouteRequested } = await import('./portalLogic');
  assert.equal(isAdminRouteRequested('#admin', ''), true);
  assert.equal(isAdminRouteRequested('#/admin', ''), true);
  assert.equal(isAdminRouteRequested('', '?admin'), true);
  assert.equal(isAdminRouteRequested('', '?admin=1'), true);
  assert.equal(isAdminRouteRequested('#faculty', ''), false);
  assert.equal(isAdminRouteRequested('', ''), false);
});

test('HD media download helpers clean Cloudinary resize params and sanitize filenames', async () => {
  const { getHdMediaUrl, sanitizeDownloadFilename } = await import('./downloadMedia');
  const resized = 'https://res.cloudinary.com/demo/image/upload/w_400,h_300,c_fill/v1700000000/sample.jpg';
  assert.equal(
    getHdMediaUrl(resized),
    'https://res.cloudinary.com/demo/image/upload/v1700000000/sample.jpg'
  );
  const multiSegmentVideo =
    'https://res.cloudinary.com/demo/video/upload/f_auto,q_auto/w_720,c_limit/v1700000000/ghs_school/videos/annual.mp4';
  assert.equal(
    getHdMediaUrl(multiSegmentVideo),
    'https://res.cloudinary.com/demo/video/upload/v1700000000/ghs_school/videos/annual.mp4'
  );
  const unversioned =
    'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_900/ghs_school/images/banner.webp';
  assert.equal(
    getHdMediaUrl(unversioned),
    'https://res.cloudinary.com/demo/image/upload/ghs_school/images/banner.webp'
  );
  const direct = 'https://firebasestorage.googleapis.com/v0/b/app/o/photo.jpg?alt=media';
  assert.equal(getHdMediaUrl(direct), direct);
  assert.equal(sanitizeDownloadFilename('Annual Day: 2026/Photo!', 'jpg'), 'annual_day_2026_photo.jpg');
  assert.equal(sanitizeDownloadFilename('   ', 'mp4'), 'ghs_media.mp4');
});

test('error formatters translate Firestore JSON and Storage codes without leaking admin email by default', async () => {
  const { formatPortalErrorMessage, formatStorageErrorMessage, countSampleRecords } = await import(
    './portalLogic'
  );

  const unauthJson = JSON.stringify({
    error: 'Missing or insufficient permissions.',
    operationType: 'delete',
    path: 'faculty/fac_01',
    authInfo: { email: null, emailVerified: null },
  });
  const defaultMsg = formatPortalErrorMessage(unauthJson);
  assert.match(defaultMsg, /authorized school Google Admin account/);
  assert.equal(defaultMsg.includes('hellovibecoding'), false);

  const unauthMsg = formatPortalErrorMessage(unauthJson, 'admin@school.edu');
  assert.match(unauthMsg, /sign in with/);
  assert.match(unauthMsg, /admin@school\.edu/);

  const wrongEmailJson = JSON.stringify({
    error: 'permission-denied',
    operationType: 'write',
    path: 'events/e1',
    authInfo: { email: 'visitor@gmail.com', emailVerified: true },
  });
  assert.match(formatPortalErrorMessage(wrongEmailJson, 'admin@school.edu'), /visitor@gmail\.com/);

  const adminCreateRuleReject = JSON.stringify({
    error: 'Missing or insufficient permissions.',
    operationType: 'create',
    path: 'faculty/fac_test_1',
    authInfo: { email: 'admin@school.edu', emailVerified: true },
  });
  assert.match(
    formatPortalErrorMessage(adminCreateRuleReject, 'admin@school.edu'),
    /firestore\.rules|field limits/i
  );

  assert.match(
    formatPortalErrorMessage(
      'Firebase: Error (auth/unauthorized-domain).',
      undefined,
      'ais-dev-example.asia-east1.run.app'
    ),
    /ais-dev-example\.asia-east1\.run\.app/
  );
  assert.match(
    formatPortalErrorMessage(
      'Firebase: Error (auth/unauthorized-domain).',
      undefined,
      'ais-dev-example.asia-east1.run.app'
    ),
    /Authorized domains/i
  );

  assert.match(
    formatStorageErrorMessage({ code: 'storage/unauthorized', message: '403' }),
    /permission denied/i
  );
  assert.match(
    formatStorageErrorMessage({ code: 'storage/bucket-not-found', message: '404' }),
    /not enabled yet/i
  );

  assert.equal(
    countSampleRecords({
      faculty: [{ isSample: true }, { isSample: false }],
      academicResults: [{ isSample: true }],
      events: [],
      sports: [{ isSample: true }],
      videos: [],
      students: [{ isSample: false }],
      timeline: [{ isSample: true }],
    }),
    4
  );
});

test('normalizeImageUrl converts Google Drive share links to direct HTTPS image URLs', async () => {
  const { normalizeImageUrl } = await import('./portalLogic');
  assert.equal(
    normalizeImageUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing'),
    'https://lh3.googleusercontent.com/d/1AbCdEfGhIjKlMnOpQrStUv=w1600'
  );
  assert.equal(
    normalizeImageUrl('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUv'),
    'https://lh3.googleusercontent.com/d/1AbCdEfGhIjKlMnOpQrStUv=w1600'
  );
  assert.equal(
    normalizeImageUrl('https://res.cloudinary.com/demo/image/upload/sample.jpg'),
    'https://res.cloudinary.com/demo/image/upload/sample.jpg'
  );
  assert.equal(normalizeImageUrl('   '), '');
});

test('faculty position assignment and drag/step reordering work across all staff roles together', async () => {
  const {
    computeFacultyOrderUpdates,
    reorderFacultyWithinRole,
    moveFacultyStepWithinRole,
    formatOrdinalPosition,
  } = await import('./portalLogic');

  assert.equal(formatOrdinalPosition(1), '#1 (1st)');
  assert.equal(formatOrdinalPosition(2), '#2 (2nd)');
  assert.equal(formatOrdinalPosition(3), '#3 (3rd)');
  assert.equal(formatOrdinalPosition(4), '#4 (4th)');
  assert.equal(formatOrdinalPosition(11), '#11 (11th)');

  const sample: FacultyMember[] = [
    { ...mockFaculty(1)[0], id: 'hr_1', fullName: 'Head Master', teachingLevel: 'HR', displayOrder: 1 },
    { ...mockFaculty(1)[0], id: 't_1', fullName: 'Teacher One', teachingLevel: 'High School', displayOrder: 2 },
    { ...mockFaculty(1)[0], id: 'c_1', fullName: 'Clerk One', teachingLevel: 'Clerk', displayOrder: 3 },
    { ...mockFaculty(1)[0], id: 'p_1', fullName: 'Peon One', teachingLevel: 'Peon', displayOrder: 4 },
  ];

  // Inserting a new teacher at #2 shifts t_1, c_1, and p_1 down cleanly in the single ranking
  const insert = computeFacultyOrderUpdates(
    sample,
    { id: 't_new', teachingLevel: 'High School' },
    2
  );
  assert.equal(insert.targetDisplayOrder, 2);
  assert.deepEqual(insert.peerUpdates, [
    { id: 't_1', displayOrder: 3 },
    { id: 'c_1', displayOrder: 4 },
    { id: 'p_1', displayOrder: 5 },
  ]);

  // Dragging Clerk above Teacher (and HR) works seamlessly in the unified ranking
  const dragged = reorderFacultyWithinRole(sample, 'c_1', 'hr_1');
  assert.deepEqual(dragged, [
    { id: 'c_1', displayOrder: 1 },
    { id: 'hr_1', displayOrder: 2 },
    { id: 't_1', displayOrder: 3 },
  ]);

  // Step move up moves Peon above Clerk
  assert.deepEqual(moveFacultyStepWithinRole(sample, 'p_1', 'up'), [
    { id: 'p_1', displayOrder: 3 },
    { id: 'c_1', displayOrder: 4 },
  ]);
  // Cannot move #1 above #1
  assert.deepEqual(moveFacultyStepWithinRole(sample, 'hr_1', 'up'), []);

  // Inserting Cooking Staff passes validation cleanly
  assert.equal(
    validateFacultyInput({
      fullName: 'Lakshmi Devi',
      subject: 'Mid-Day Meal Cook',
      department: 'Mid-Day Meal Kitchen',
      teachingLevel: 'Cooking Staff',
      shortIntro: 'Prepares nutritious mid-day meals for students every day.',
      qualifications: 'Cooking Staff',
      experienceYears: 8,
    }),
    null
  );
});

test('isUrlReferencedInPortal detects URLs saved in any section before discarding unsaved uploads', async () => {
  const { isUrlReferencedInPortal } = await import('./portalLogic');
  const data = {
    collegeInfo: {
      heroImageUrl: 'https://res.cloudinary.com/demo/image/upload/ghs_school/images/hero.webp',
      heroImages: ['https://res.cloudinary.com/demo/image/upload/ghs_school/images/hero2.webp'],
    },
    faculty: [
      {
        photoUrl: 'https://res.cloudinary.com/demo/image/upload/ghs_school/images/fac.webp',
        achievementPhotos: ['https://res.cloudinary.com/demo/image/upload/ghs_school/images/cert.webp'],
      },
    ],
    academicResults: [
      { bannerImageUrl: 'https://res.cloudinary.com/demo/image/upload/ghs_school/images/res.webp' },
    ],
    events: [
      {
        coverImageUrl: 'https://res.cloudinary.com/demo/image/upload/ghs_school/images/evt.webp',
        galleryImages: ['https://res.cloudinary.com/demo/image/upload/ghs_school/images/evt2.webp'],
      },
    ],
    sports: [
      { playerPhotoUrl: 'https://res.cloudinary.com/demo/image/upload/ghs_school/images/spt.webp' },
    ],
    videos: [
      { videoUrl: 'https://res.cloudinary.com/demo/video/upload/ghs_school/videos/vid.mp4' },
    ],
    students: [
      { photoUrl: 'https://res.cloudinary.com/demo/image/upload/ghs_school/images/stu.webp' },
    ],
  };

  assert.equal(isUrlReferencedInPortal('https://res.cloudinary.com/demo/image/upload/ghs_school/images/hero2.webp', data), true);
  assert.equal(isUrlReferencedInPortal('https://res.cloudinary.com/demo/image/upload/ghs_school/images/cert.webp', data), true);
  assert.equal(isUrlReferencedInPortal('https://res.cloudinary.com/demo/video/upload/ghs_school/videos/vid.mp4', data), true);
  assert.equal(isUrlReferencedInPortal('https://res.cloudinary.com/demo/image/upload/ghs_school/images/unsaved.webp', data), false);
  assert.equal(isUrlReferencedInPortal('   ', data), false);
});

test('teacher subject presets contain the 6 required school subjects and show strictly for teacher roles', async () => {
  const { TEACHER_SUBJECTS, isTeacherRole, isPresetTeacherSubject } = await import('./portalLogic');
  assert.deepEqual(
    [...TEACHER_SUBJECTS],
    ['Kannada', 'English', 'Hindi', 'Mathematics', 'Science', 'Social Science']
  );
  assert.equal(isTeacherRole('High School'), true);
  assert.equal(isTeacherRole('Science'), true);
  assert.equal(isTeacherRole(undefined), true);
  assert.equal(isTeacherRole('HR'), false);
  assert.equal(isTeacherRole('Clerk'), false);
  assert.equal(isTeacherRole('Peon'), false);
  assert.equal(isTeacherRole('Cooking Staff'), false);
  assert.equal(isPresetTeacherSubject('Kannada'), true);
  assert.equal(isPresetTeacherSubject('social science'), true);
  assert.equal(isPresetTeacherSubject('Mid-Day Meal Cook'), false);
  assert.equal(isPresetTeacherSubject(''), false);
});

test('deriveCloudinaryVideoThumbnail and resolveVideoThumbnailUrl extract video frame automatically', async () => {
  const { deriveCloudinaryVideoThumbnail, resolveVideoThumbnailUrl } = await import('./portalLogic');

  const sampleMp4 = 'https://res.cloudinary.com/dbh6bcpa9/video/upload/v1798489349/ghs_school/videos/annual_day.mp4';
  const expectedThumb = 'https://res.cloudinary.com/dbh6bcpa9/video/upload/f_jpg,q_auto,w_960,c_limit/v1798489349/ghs_school/videos/annual_day.jpg';

  assert.equal(deriveCloudinaryVideoThumbnail(sampleMp4), expectedThumb);

  const transformedWebm = 'https://res.cloudinary.com/dbh6bcpa9/video/upload/f_auto,q_auto/ghs_school/videos/sports.webm';
  assert.equal(
    deriveCloudinaryVideoThumbnail(transformedWebm),
    'https://res.cloudinary.com/dbh6bcpa9/video/upload/f_jpg,q_auto,w_960,c_limit/ghs_school/videos/sports.jpg'
  );

  // Even if an old thumbnailUrl was saved on a Cloudinary video, direct Cloudinary frame takes priority cleanly
  assert.equal(
    resolveVideoThumbnailUrl({ videoUrl: sampleMp4, thumbnailUrl: '' }),
    expectedThumb
  );
  // Direct non-Cloudinary MP4 returns undefined so UI can render <video #t=0.5> live frame
  assert.equal(
    resolveVideoThumbnailUrl({ videoUrl: 'https://cdn.example.com/clip.mp4', thumbnailUrl: '' }),
    undefined
  );
  // Unsafe schemes are rejected
  assert.equal(deriveCloudinaryVideoThumbnail('javascript:alert(1)'), undefined);
});

test('filterReplacedCloudinaryUrls and isUrlReferencedInPortal deduplicate derived video thumbnails sharing the same publicId', async () => {
  const { filterReplacedCloudinaryUrls, getManagedCloudinaryAssetKey, isUrlReferencedInPortal } =
    await import('./portalLogic');

  const vidUrl = 'https://res.cloudinary.com/dbh6bcpa9/video/upload/v1798489349/ghs_school/videos/annual_day.mp4';
  const thumbUrl = 'https://res.cloudinary.com/dbh6bcpa9/video/upload/f_jpg,q_auto,w_960,c_limit/v1798489349/ghs_school/videos/annual_day.jpg';
  const oldSeparateImageThumb = 'https://res.cloudinary.com/dbh6bcpa9/image/upload/v1798489000/ghs_school/images/old_poster.webp';

  assert.equal(getManagedCloudinaryAssetKey(vidUrl), 'video:ghs_school/videos/annual_day');
  assert.equal(getManagedCloudinaryAssetKey(thumbUrl), 'video:ghs_school/videos/annual_day');
  assert.equal(getManagedCloudinaryAssetKey(oldSeparateImageThumb), 'image:ghs_school/images/old_poster');

  // If the video URL stays, removing or changing the derived thumb URL MUST NOT mark the video asset for deletion
  assert.deepEqual(filterReplacedCloudinaryUrls([vidUrl, thumbUrl], [vidUrl]), []);

  // Replacing with a new separate image poster DOES mark the old separate poster for cleanup
  assert.deepEqual(
    filterReplacedCloudinaryUrls([vidUrl, oldSeparateImageThumb], [vidUrl, thumbUrl]),
    [oldSeparateImageThumb]
  );

  // Deleting the whole video deduplicates vidUrl + thumbUrl to a single deletion call
  assert.deepEqual(filterReplacedCloudinaryUrls([vidUrl, thumbUrl], []), [vidUrl]);

  // Derived thumbnail is recognized as referenced when parent video URL is saved
  assert.equal(isUrlReferencedInPortal(thumbUrl, { videos: [{ videoUrl: vidUrl }] }), true);
});

test('multi-year result banners sort current first then newest year descending and wrap slide indices', async () => {
  const {
    getOrderedResultBanners,
    getNextResultBannerIndex,
    getPrevResultBannerIndex,
  } = await import('./portalLogic');

  const mk = (id: string, academicYear: string, isCurrent: boolean): AcademicResult => ({
    id,
    academicYear,
    overallPassPercentage: 98,
    sciencePassPercentage: 98,
    commercePassPercentage: 98,
    artsPassPercentage: 98,
    distinctionCount: 100,
    topScoreSummary: `${academicYear} Results`,
    achievementsNote: 'Notes',
    isCurrent,
    isSample: false,
  });

  const ordered = getOrderedResultBanners([
    mk('r1', '2021-2022', false),
    mk('r2', '2024-2025', false),
    mk('r3', '2023-2024', true),
    mk('r4', '2022-2023', false),
  ]);

  assert.deepEqual(
    ordered.map((r) => r.academicYear),
    ['2023-2024', '2024-2025', '2022-2023', '2021-2022']
  );

  assert.equal(getNextResultBannerIndex(3, 4), 0);
  assert.equal(getPrevResultBannerIndex(0, 4), 3);
  assert.equal(getNextResultBannerIndex(0, 1), 0);
});

test('drawings filter, sort, validate, and achievements helpers behave reliably', async () => {
  const {
    filterDrawingsByType,
    validateDrawingInput,
    sortAchievements,
    validateAchievementInput,
    isUrlReferencedInPortal,
    countSampleRecords,
  } = await import('./portalLogic');

  const drawings = [
    {
      id: 'd2',
      title: 'Sketch 2',
      mediaType: 'video' as const,
      mediaUrl: 'https://res.cloudinary.com/demo/video/upload/ghs_school/videos/draw.mp4',
      year: '2026',
      displayOrder: 2,
      isSample: true,
    },
    {
      id: 'd1',
      title: 'Sketch 1',
      mediaType: 'image' as const,
      mediaUrl: 'https://res.cloudinary.com/demo/image/upload/ghs_school/images/draw.jpg',
      year: '2025',
      displayOrder: 1,
      isSample: false,
    },
  ];

  assert.deepEqual(filterDrawingsByType(drawings, 'all').map((d) => d.id), ['d1', 'd2']);
  assert.deepEqual(filterDrawingsByType(drawings, 'image').map((d) => d.id), ['d1']);
  assert.deepEqual(filterDrawingsByType(drawings, 'video').map((d) => d.id), ['d2']);
  assert.equal(validateDrawingInput(drawings[0]), null);
  assert.ok(validateDrawingInput({ ...drawings[0], mediaUrl: 'javascript:alert(1)' }));

  const achievements = [
    {
      id: 'a2',
      title: 'Award 2',
      photoUrl: 'https://res.cloudinary.com/demo/image/upload/ghs_school/images/a2.jpg',
      year: '2025',
      displayOrder: 2,
      isSample: true,
    },
    {
      id: 'a1',
      title: 'Award 1',
      photoUrl: 'https://res.cloudinary.com/demo/image/upload/ghs_school/images/a1.jpg',
      year: '2026',
      displayOrder: 1,
      isSample: false,
    },
  ];

  assert.deepEqual(sortAchievements(achievements).map((a) => a.id), ['a1', 'a2']);
  assert.equal(validateAchievementInput(achievements[0]), null);
  assert.ok(validateAchievementInput({ ...achievements[0], photoUrl: '' }));

  assert.equal(
    isUrlReferencedInPortal(drawings[0].mediaUrl, { drawings }),
    true
  );
  assert.equal(
    isUrlReferencedInPortal(achievements[0].photoUrl, { achievements }),
    true
  );
  assert.equal(
    countSampleRecords({
      faculty: [],
      academicResults: [],
      events: [],
      sports: [],
      videos: [],
      drawings,
      achievements,
      students: [],
      timeline: [],
    }),
    2
  );
});



