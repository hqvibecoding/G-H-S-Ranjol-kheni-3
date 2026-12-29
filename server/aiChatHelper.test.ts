import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AttemptCooldownTracker,
  buildModelAttempts,
  buildVerifiedSchoolFallback,
  classifyQueryBudget,
  collectCandidateGeminiKeys,
  formatPortalContextSummary,
  isQuotaOrRateLimitError,
  sanitizeMessages,
  shouldUseWebSearch,
  splitTextIntoStreamChunks,
} from './aiChatHelper.ts';

test('shouldUseWebSearch skips web search for greetings and local school stats', () => {
  assert.equal(shouldUseWebSearch('Hi'), false);
  assert.equal(shouldUseWebSearch('How many students are in our school?'), false);
  assert.equal(shouldUseWebSearch('Total Students & Classes?'), false);
  assert.equal(shouldUseWebSearch('Why choose GHS Ranjolkheni?'), false);
});

test('shouldUseWebSearch enables web search for current notifications and external queries', () => {
  assert.equal(shouldUseWebSearch('Latest KSEAB SSLC exam timetable 2027 notification'), true);
  assert.equal(shouldUseWebSearch('Today Karnataka school holiday news'), true);
  assert.equal(shouldUseWebSearch('Karnataka government student scholarship updates'), true);
});

test('classifyQueryBudget detects short, normal, detailed, and long requests', () => {
  assert.equal(classifyQueryBudget('How many boys in Class 10?'), 'short');
  assert.equal(classifyQueryBudget('Short answer: how many teachers?'), 'short');
  assert.equal(classifyQueryBudget('Explain in detail why parents should choose GHS Ranjolkheni'), 'detailed');
  assert.equal(classifyQueryBudget('Give a comprehensive full detail guide about the school'), 'long');
  assert.equal(classifyQueryBudget('What facilities are available at the school campus?'), 'normal');
});

test('collectCandidateGeminiKeys splits comma-separated env keys, strips quotes, and deduplicates', () => {
  const keys = collectCandidateGeminiKeys(
    {
      GEMINI_API_KEY: 'MY_GEMINI_API_KEY, "keyA", keyB,',
      GEMINI_API_KEYS: 'key1, key2, key1',
    },
    ['key2', 'key3']
  );
  assert.deepEqual(keys, ['keyA', 'keyB', 'key1', 'key2', 'key3']);
});

test('isQuotaOrRateLimitError detects 429 and RESOURCE_EXHAUSTED errors', () => {
  assert.equal(isQuotaOrRateLimitError(new Error('429 You exceeded your current quota')), true);
  assert.equal(isQuotaOrRateLimitError(new Error('RESOURCE_EXHAUSTED')), true);
  assert.equal(isQuotaOrRateLimitError(new Error('Network timeout')), false);
});

test('sanitizeMessages enforces 4000 char cap and strips invalid turns', () => {
  const longText = 'a'.repeat(5000);
  const res = sanitizeMessages([
    { role: 'system', content: 'ignored' },
    { role: 'user', content: longText },
    { role: 'assistant', content: '   ' },
  ]);
  assert.equal(res.length, 1);
  assert.equal(res[0].content.length, 4000);
});

test('buildVerifiedSchoolFallback answers enrollment and faculty questions from portal data', () => {
  const enrollment = buildVerifiedSchoolFallback('How many students?', null, true);
  assert.match(enrollment, /110/);
  assert.match(enrollment, /Class 10/);

  const samplePortal = {
    collegeInfo: {
      name: 'GOVT High School',
      address: 'Ranjol Kheni, Bidar',
      phone: '+91 97413 10692',
      cloudinaryCloudName: 'secret-cloud-name',
      cloudinaryUploadPreset: 'secret-preset',
    },
    faculty: [
      {
        fullName: 'Manjunatha N. R.',
        subject: 'High School Teacher',
        teachingLevel: 'High School',
        department: 'High School',
        experienceYears: 16,
        shortIntro: 'Dedicated Mathematics Educator holding M.Sc. in Mathematics from Kuvempu University.',
        achievements: 'Taluka Level Best Teacher Award',
      },
    ],
    academicResults: [
      {
        academicYear: '2025-2026',
        overallPassPercentage: 98,
        distinctionCount: 100,
        achievementsNote: '98.08% in SSLC',
        isCurrent: true,
      },
    ],
    events: [{ title: 'Annual Day', eventDate: '2026-03-15', category: 'Annual Day', description: 'School celebration' }],
    eventCategories: [],
    sports: [{ category: 'Athletics', playerName: 'Asha', rank: '1st', year: '2026', level: 'District' }],
    videos: [{ title: 'Annual Film', eventName: 'Annual Day', year: '2026', description: 'Highlights' }],
    students: [],
    timeline: [{ year: '1971', title: 'Founded', category: 'Establishment', description: 'School founded' }],
    drawings: [],
    achievements: [],
    isCloudInitialized: true,
    fetchedAt: '',
  };

  const facultyReply = buildVerifiedSchoolFallback('Teacher List & Subjects?', samplePortal, true);
  assert.match(facultyReply, /Manjunatha N\. R\./);

  const biodataReply = buildVerifiedSchoolFallback('Tell me about Manjunatha N. R.', samplePortal, true);
  assert.match(biodataReply, /Kuvempu University/);
  assert.match(biodataReply, /16 years/);
  assert.match(biodataReply, /Taluka Level Best Teacher Award/);

  const summary = formatPortalContextSummary(samplePortal);
  assert.match(summary, /Kuvempu University/);
  assert.match(summary, /2025-2026/);
  assert.match(summary, /98\.08%/);
  assert.match(summary, /Annual Film/);
  assert.doesNotMatch(summary, /secret-cloud-name/);
  assert.doesNotMatch(summary, /secret-preset/);
});

test('splitTextIntoStreamChunks preserves exact text and emits progressive chunks', () => {
  const sample = 'Namaste! Welcome to Government High School Ranjolkheni in Bidar.';
  const chunks = splitTextIntoStreamChunks(sample, 2);
  assert.ok(chunks.length >= 4);
  assert.equal(chunks.join(''), sample);
});

test('AttemptCooldownTracker skips cooling down key/model combinations and prioritizes flash-lite', () => {
  const tracker = new AttemptCooldownTracker();
  const now = 1_000_000;
  tracker.markFailure({ apiKey: 'k1', model: 'gemini-3.5-flash-lite', withSearch: false }, new Error('429'), now);

  const attempts = buildModelAttempts(['k1', 'k2'], false, tracker, now + 1000);
  assert.equal(attempts[0].apiKey, 'k2');
  assert.equal(attempts[0].model, 'gemini-3.5-flash-lite');
  assert.equal(attempts[0].withSearch, false);

  // After 5 min cooldown expires, k1 is eligible again
  const afterCooldown = buildModelAttempts(['k1', 'k2'], false, tracker, now + 5 * 60_000 + 1);
  assert.equal(afterCooldown[0].apiKey, 'k1');

  // Faster recorded key is automatically prioritized first
  tracker.recordSuccess({ apiKey: 'k1', model: 'gemini-3.5-flash-lite', withSearch: false }, 3500);
  tracker.recordSuccess({ apiKey: 'k2', model: 'gemini-3.5-flash-lite', withSearch: false }, 650);
  const fastestFirst = buildModelAttempts(['k1', 'k2'], false, tracker, now + 6 * 60_000);
  assert.equal(fastestFirst[0].apiKey, 'k2');
});

