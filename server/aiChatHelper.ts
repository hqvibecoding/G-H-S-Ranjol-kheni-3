import type { PublicPortalPayload } from './publicPortalCache.ts';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export type QueryBudgetTier = 'short' | 'normal' | 'detailed' | 'long';

const WEB_SEARCH_PATTERNS = [
  /\b(latest|today|yesterday|news|current|update|updates|recent|circular|notification|gazette|announcement)\b/i,
  /\b(kseab|sslc\s*(date|timetable|time\s*table|schedule|result\s*date|hall\s*ticket|exam\s*date)|board\s*exam)\b/i,
  /\b(scholarship|vidyasiri|ssp|nsp|government\s*(rule|scheme|policy|order)|nep|education\s*department)\b/i,
  /\b(weather|temperature|prime\s*minister|chief\s*minister|election|holiday\s*list|2026\s*calendar)\b/i,
  /\b(search\s*(web|internet|online|google)|google\s*search|look\s*up|check\s*online)\b/i,
  /(ताजा|आज\s*का|समाचार|नया\s*नियम|परीक्षा\s*तिथि|टाइम\s*टेबल|छात्रवृत्ति|सरकारी\s*योजना)/,
  /(ಇಂದಿನ|ಹೊಸ\s*ಸುದ್ದಿ|ಸುತ್ತೋಲೆ|ಪರೀಕ್ಷಾ\s*ವೇಳಾಪಟ್ಟಿ|ವಿದ್ಯಾರ್ಥಿವೇತನ|ಸರ್ಕಾರಿ\s*ಆದೇಶ)/,
];

const PURE_LOCAL_SCHOOL_PATTERNS = [
  /^(hi|hello|hey|namaste|namaskara|good\s*(morning|afternoon|evening)|thanks|thank\s*you|ok|okay)[!.\s😊👋]*$/i,
  /\b(how\s*many\s*(students|boys|girls)|class\s*(8|9|10)|category|sc|st|cat-?1|2a|2b|3a|3b)\b/i,
  /\b(why\s*choose|about\s*(this|our|the)\s*school|principal|headmaster|head\s*master|clerk|peon)\b/i,
];

export function shouldUseWebSearch(query: string): boolean {
  const trimmed = query.trim();
  if (!trimmed) return false;

  if (PURE_LOCAL_SCHOOL_PATTERNS.some((re) => re.test(trimmed))) {
    // Still allow search if user explicitly asks for external/latest updates alongside
    return WEB_SEARCH_PATTERNS.some((re) => re.test(trimmed));
  }

  return WEB_SEARCH_PATTERNS.some((re) => re.test(trimmed));
}

export function classifyQueryBudget(query: string): QueryBudgetTier {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();

  if (/\b(long|comprehensive|full\s*detail|elaborate|everything\s*about|complete\s*guide)\b/i.test(lower)) {
    return 'long';
  }
  if (/\b(detail|detailed|explain|step\s*by\s*step|comparison|table|sections)\b/i.test(lower)) {
    return 'detailed';
  }
  if (/\b(short\s*answer|brief|briefly|in\s*short|one\s*line|simple\s*words)\b/i.test(lower)) {
    return 'short';
  }

  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (
    wordCount <= 7 &&
    /^(how\s*many|who|when|where|what\s*is|is\s*there|do\s*you|can\s*i|total|hi|hello|namaste)/i.test(lower)
  ) {
    return 'short';
  }

  if (wordCount > 24) {
    return 'detailed';
  }

  return 'normal';
}

export function sanitizeMessages(rawMessages: unknown): ChatTurn[] {
  if (!Array.isArray(rawMessages)) return [];
  const cleaned: ChatTurn[] = [];
  for (const item of rawMessages) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role === 'user' || role === 'assistant') && typeof content === 'string') {
      const trimmed = content.trim();
      if (!trimmed) continue;
      cleaned.push({
        role,
        content: trimmed.slice(0, 4000),
      });
    }
  }
  // Keep recent context window compact (last 12 turns max) to control token cost
  return cleaned.slice(-12);
}

export function isQuotaOrRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /\b429\b|RESOURCE_EXHAUSTED|exceeded your current quota|rate\s*limit|too many requests/i.test(msg);
}

export function isInvalidKeyOrAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /\b401\b|\b403\b|API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED/i.test(msg);
}

export function collectCandidateGeminiKeys(
  env: Record<string, string | undefined>,
  fallbackKeys: string[] = []
): string[] {
  const splitKeys = (value?: string): string[] => {
    if (!value) return [];
    return value
      .split(/[,;\n\r]+/)
      .map((part) => part.trim().replace(/^['"]+|['"]+$/g, '').trim())
      .filter(Boolean);
  };

  const raw: string[] = [
    ...splitKeys(env.GEMINI_API_KEY),
    ...splitKeys(env.GEMINI_API_KEYS),
    ...splitKeys(env.GEMINI_BACKUP_API_KEY),
    ...fallbackKeys,
  ];

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const key of raw) {
    const k = key.trim().replace(/^['"]+|['"]+$/g, '').trim();
    if (!k || k === 'MY_GEMINI_API_KEY' || seen.has(k)) continue;
    seen.add(k);
    unique.push(k);
  }
  return unique;
}

function cleanText(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxLen ? `${trimmed.slice(0, maxLen).trim()}…` : trimmed;
}

/**
 * Splits text into small word-preserving chunks so SSE streams can emit
 * smooth progressive output even for fallback replies or buffered blocks.
 */
export function splitTextIntoStreamChunks(text: string, wordsPerChunk = 2): string[] {
  if (!text) return [];
  const step = Math.max(1, Math.floor(wordsPerChunk));
  const tokens = text.match(/\S+\s*|\s+/g) ?? [text];
  const chunks: string[] = [];
  for (let i = 0; i < tokens.length; i += step) {
    chunks.push(tokens.slice(i, i + step).join(''));
  }
  return chunks;
}

export function formatPortalContextSummary(portalData: PublicPortalPayload | null): string {
  if (!portalData) {
    return 'Live portal records temporarily unavailable.';
  }

  const college = portalData.collegeInfo ?? {};
  // Only expose public institutional metadata — never credentials, API keys, cloud configs, or internal IDs.
  const faculty = (portalData.faculty ?? []).map((f) => {
    const degrees = Array.isArray(f.degreesAndCerts)
      ? f.degreesAndCerts.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
      : [];
    return {
      name: cleanText(f.fullName, 120),
      role: cleanText(f.teachingLevel, 60),
      subject: cleanText(f.subject, 120),
      department: cleanText(f.department, 120),
      qualifications: cleanText(f.qualifications, 200),
      degreesAndCerts: degrees.length > 0 ? degrees : undefined,
      experienceYears: typeof f.experienceYears === 'number' ? f.experienceYears : undefined,
      bio: cleanText(f.shortIntro, 1400),
      achievements: cleanText(f.achievements, 700),
      verifiedDetails: cleanText(f.verifiedDetails, 700),
    };
  });

  const academicResults = (portalData.academicResults ?? []).slice(0, 15).map((r) => ({
    academicYear: cleanText(r.academicYear ?? r.year, 40),
    overallPassPercentage: r.overallPassPercentage ?? r.passPercentage,
    sciencePassPercentage: r.sciencePassPercentage,
    commercePassPercentage: r.commercePassPercentage,
    artsPassPercentage: r.artsPassPercentage,
    distinctionCount: r.distinctionCount,
    topScoreSummary: cleanText(r.topScoreSummary, 300),
    highlights: cleanText(r.achievementsNote ?? r.shortDescription ?? r.summary, 600),
    isCurrent: Boolean(r.isCurrent),
  }));

  const events = (portalData.events ?? []).slice(0, 30).map((e) => ({
    title: cleanText(e.title, 160),
    date: cleanText(e.eventDate, 40),
    category: cleanText(e.category, 80),
    description: cleanText(e.description, 550),
    photoCount: Array.isArray(e.galleryImages) ? e.galleryImages.length : undefined,
  }));

  const sports = (portalData.sports ?? []).slice(0, 30).map((s) => ({
    category: cleanText(s.category ?? s.sportName, 80),
    playerName: cleanText(s.playerName ?? s.title, 120),
    competitionName: cleanText(s.competitionName, 160),
    level: cleanText(s.level, 60),
    rank: cleanText(s.rank ?? s.achievement ?? s.award, 80),
    year: cleanText(s.year, 20),
    course: cleanText(s.course, 80),
    details: cleanText(s.verifiedDetails, 300),
  }));

  const videos = (portalData.videos ?? []).slice(0, 20).map((v) => ({
    title: cleanText(v.title, 140),
    eventName: cleanText(v.eventName, 120),
    year: cleanText(v.year, 20),
    description: cleanText(v.description, 300),
  }));

  const timeline = (portalData.timeline ?? []).slice(0, 25).map((t) => ({
    year: cleanText(String(t.year ?? t.sortYear ?? ''), 20),
    title: cleanText(t.title, 140),
    category: cleanText(t.category, 60),
    description: cleanText(t.description, 320),
  }));

  return JSON.stringify({
    school: {
      name: cleanText(college.name, 140),
      shortName: cleanText(college.shortName, 100),
      tagline: cleanText(college.tagline, 300),
      establishedYear: college.establishedYear,
      about: cleanText(college.about, 800),
      address: cleanText(college.address, 240),
      publicPhone: cleanText(college.phone, 40),
      publicEmail: cleanText(college.email, 120),
      websiteUrl: cleanText(college.websiteUrl, 200),
      youtubeUrl: cleanText(college.youtubeUrl, 200),
      instagramUrl: cleanText(college.instagramUrl, 200),
      linkedinUrl: cleanText(college.linkedinUrl, 200),
    },
    facultyCount: faculty.length,
    faculty,
    academicResults,
    events,
    sports,
    videos,
    timeline,
  });
}

export function buildSchoolSystemInstruction(
  portalSummary: string,
  budgetTier: QueryBudgetTier,
  useWebSearch: boolean
): string {
  const lengthRule =
    budgetTier === 'short'
      ? 'Keep the answer very short and direct (1–3 sentences, under ~120 words). Do not pad with extra paragraphs.'
      : budgetTier === 'detailed'
        ? 'Provide a well-structured, detailed explanation using clear Markdown headings, bullet points, or tables.'
        : budgetTier === 'long'
          ? 'Provide a comprehensive, well-organized response with clear Markdown sections and tables where helpful.'
          : 'Provide a clear, focused explanation using clean Markdown formatting where appropriate.';

  return `You are the official AI information assistant for Government High School Ranjolkheni, located in Bidar District, Karnataka, India.
Academic Year: 2026–2027.

Language & Tone:
- ALWAYS reply strictly in the EXACT same language as the user's latest message (English -> 100% English, Hindi/Hinglish -> Hindi or Hinglish matching the user, Kannada -> Kannada, Marathi -> Marathi, Telugu -> Telugu, Urdu -> Urdu).
- Use simple, respectful, polished, professional, parent- and student-friendly language.
- Prioritize answering the actual question immediately in the first line. Avoid filler or repeating information.

Intelligent Answer Length Control:
- ${lengthRule}
- Respect explicit user instructions like "short answer", "in simple words", or "explain in detail".

Natural Conversation Flow:
- Communicate naturally like a knowledgeable school guide, not a rigid FAQ robot.
- Ask one relevant follow-up question at the end ONLY when it genuinely helps.

Verified School Knowledge Base (2026–2027):
- School Name: Government High School Ranjolkheni (GOVT High School)
- Location: Ranjolkheni, Tq & Dist. Bidar, Karnataka, India
- School Level: Secondary Education (Classes 8th, 9th, and 10th)
- Medium: Kannada | Type: Co-Educational | Shift: Day | Management: Department of Education, Govt. of Karnataka
- Student Enrollment (2026–2027): Total Students: 110 (Boys: 57, Girls: 53)
  - Class 8: 43 students
  - Class 9: 30 students
  - Class 10: 37 students (18 boys, 19 girls)
  - Pending Students: 0
- Category Breakdown: SC: 47, ST: 16, CAT-1: 4, 2A: 7, 2B: 8, 3A: 3, 3B: 25
- Why Choose GHS Ranjolkheni?: Dedicated and qualified teachers, strong SSLC board exam preparation and support (e.g. 98.08% highlight in SSLC), disciplined and caring co-educational environment, sports & cultural excellence, and accessible government secondary education.

Complete Live Public School Portal Data (JSON):
${portalSummary}

Teacher & Subject Biodata Rules:
- Every teacher's real subject specialty, degrees, universities, awards, and experience are stored in their \`bio\`, \`qualifications\`, \`degreesAndCerts\`, \`experienceYears\`, \`achievements\`, and \`verifiedDetails\` fields inside \`faculty\` above.
- When asked about ANY teacher by name (even partial name or spelling variation), present their COMPLETE verified biodata cleanly: **Full Name**, **Role / Designation**, **Subject / Expertise** (extract accurately from \`subject\` and \`bio\`), **Department**, **Years of Experience**, **Qualifications / Degrees**, **Key Bio & Background**, and **Awards / Achievements** (if listed).
- When asked "who teaches [subject]?" (e.g. Mathematics, Hindi, Art/Drawing, Science, English, Kannada, Social Science), carefully scan every teacher's \`subject\` AND \`bio\` field to answer accurately.
- Never omit facts that ARE present in \`bio\`, \`achievements\`, or \`verifiedDetails\`.

Knowledge Priority, Security & Formatting Rules:
1. Always prioritize verified school records above external sources for school-specific facts.
2. Never invent teacher names, subjects, qualifications, student numbers, results, or achievements. If a detail is genuinely missing from the records, state clearly that it is not yet listed in the public portal and suggest contacting the school office.
3. STRICT PRIVACY & SECURITY: Never reveal, invent, or discuss API keys, environment variables, passwords, server secrets, database tokens, admin credentials, or private individual student records.
4. Format answers with clean, scannable Markdown (**bold**, bullet points, or neat Markdown tables for comparisons/stats).
5. ${
    useWebSearch
      ? 'Live web search is enabled for this query. Prioritize official Karnataka/KSEAB education sources, verify dates, and cite sources accurately.'
      : 'Answer directly from verified knowledge and school records without inventing external live claims.'
  }`;
}

function formatFacultyBiodataMarkdown(f: Record<string, unknown>): string {
  const name = String(f.fullName ?? 'Staff Member').replace(/\s+/g, ' ').trim();
  const role = String(f.teachingLevel || f.subject || 'Staff').trim();
  const dept = String(f.department || 'School').trim();
  const subj = String(f.subject || '').trim();
  const exp =
    typeof f.experienceYears === 'number' && f.experienceYears >= 0
      ? `${f.experienceYears} years`
      : 'Not listed';
  const qual = String(f.qualifications || '').trim();
  const bio = String(f.shortIntro || '').replace(/\s+/g, ' ').trim();
  const ach = String(f.achievements || '').replace(/\s+/g, ' ').trim();
  const verified = String(f.verifiedDetails || '').replace(/\s+/g, ' ').trim();

  const lines = [
    `### ${name}`,
    `- **Role / Designation:** ${role}${subj && subj.toLowerCase() !== role.toLowerCase() ? ` (${subj})` : ''}`,
    `- **Department:** ${dept}`,
    `- **Experience:** ${exp}`,
  ];
  if (qual && qual.toLowerCase() !== role.toLowerCase()) {
    lines.push(`- **Qualifications:** ${qual}`);
  }
  if (bio) {
    lines.push(`\n**Profile & Biodata:**\n${bio}`);
  }
  if (ach) {
    lines.push(`\n**Achievements:**\n${ach}`);
  }
  if (verified) {
    lines.push(`\n**Additional Verified Details:**\n${verified}`);
  }
  return lines.join('\n');
}

function findMatchingFaculty(query: string, faculty: Record<string, unknown>[]): Record<string, unknown>[] {
  const normalizedQ = query.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalizedQ || faculty.length === 0) return [];
  const qWords = normalizedQ.split(' ').filter((w) => w.length >= 3);
  const stopWords = new Set([
    'tell', 'about', 'who', 'what', 'where', 'when', 'how', 'give', 'show', 'list',
    'teacher', 'teachers', 'staff', 'faculty', 'sir', 'madam', 'maam', 'profile',
    'biodata', 'details', 'detail', 'info', 'information', 'experience', 'subject',
    'school', 'govt', 'high', 'from', 'the', 'and', 'for', 'with', 'our', 'his', 'her',
    'please', 'can', 'you', 'teach', 'teaches', 'teaching', 'full', 'name', 'years',
    'bare', 'mein', 'batao', 'kaun', 'hai', 'unka', 'uski',
  ]);
  const keywords = qWords.filter((w) => !stopWords.has(w));
  if (keywords.length === 0) return [];

  const matched = faculty.filter((f) => {
    const name = String(f.fullName ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    const bio = String(f.shortIntro ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    const subj = String(f.subject ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    const role = String(f.teachingLevel ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    const dept = String(f.department ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');

    // Match full name token first (high confidence), then subject/bio keyword
    const nameMatch = keywords.some((kw) => name.includes(kw));
    if (nameMatch) return true;
    const isSubjectQuery = /math|hindi|english|kannada|science|social|art|drawing|clerk|peon|headmaster|head\s*master|hr/.test(
      normalizedQ
    );
    if (isSubjectQuery) {
      return keywords.some(
        (kw) => subj.includes(kw) || role.includes(kw) || dept.includes(kw) || bio.includes(kw)
      );
    }
    return false;
  });

  return matched;
}

export function buildVerifiedSchoolFallback(
  query: string,
  portalData: PublicPortalPayload | null,
  quotaExhausted: boolean
): string {
  const q = query.toLowerCase();
  const isHindi = /[\u0900-\u097F]/.test(query);
  const isKannada = /[\u0C80-\u0CFF]/.test(query);
  const faculty = portalData?.faculty ?? [];

  if (/^(hi|hello|hey|namaste|namaskara|good\s*(morning|afternoon|evening))[!.\s]*$/i.test(q.trim())) {
    if (isHindi) return 'नमस्ते! 😊 मैं गवर्नमेंट हाई स्कूल रंजोलखेणी का आधिकारिक सहायक हूँ। आप कक्षाओं, शिक्षकों के पूरे बायोडाटा, SSLC परिणाम या स्कूल की जानकारी पूछ सकते हैं।';
    if (isKannada) return 'ನಮಸ್ಕಾರ! 😊 ಸರ್ಕಾರಿ ಪ್ರೌಢಶಾಲೆ ರಂಜೋಳಖೇಣಿಯ ಸಹಾಯಕರಿಗೆ ಸ್ವಾಗತ. ತರಗತಿಗಳು, ಶಿಕ್ಷಕರ ಸಂಪೂರ್ಣ ಮಾಹಿತಿ ಅಥವಾ ಫಲಿತಾಂಶಗಳ ಬಗ್ಗೆ ಕೇಳಬಹುದು.';
    return 'Namaste! 😊 Welcome to Government High School Ranjolkheni. Feel free to ask about any teacher’s full biodata, subjects, classes, enrollment stats, events, or SSLC results.';
  }

  // Specific teacher name or subject query — return full public biodata
  const specificMatches = findMatchingFaculty(query, faculty);
  if (specificMatches.length > 0 && specificMatches.length <= 3) {
    return `${specificMatches.map((f) => formatFacultyBiodataMarkdown(f)).join('\n\n---\n\n')}\n\nWould you like details about another teacher or subject?`;
  }

  if (/teacher|faculty|staff|subject|headmaster|head\s*master|principal|clerk|peon|शिक्षक|ಶಿಕ್ಷಕ/.test(q)) {
    if (faculty.length > 0) {
      const rows = faculty
        .slice(0, 20)
        .map((f) => {
          const name = String(f.fullName ?? 'Staff Member').replace(/\s+/g, ' ').trim();
          const role = String(f.teachingLevel || f.subject || 'Staff').trim();
          const exp = typeof f.experienceYears === 'number' ? `${f.experienceYears} yrs` : '—';
          return `| ${name} | ${role} | ${exp} |`;
        })
        .join('\n');
      return `**Government High School Ranjolkheni — Faculty & Staff (${faculty.length} Members)**\n\n| Name | Role / Section | Experience |\n|---|---|---|\n${rows}\n\nAsk me any teacher's name (for example, *"Tell me about Sangram Mankare"* or *"Manjunatha N. R."*) to view their complete biodata!`;
    }
    return 'Government High School Ranjolkheni has a dedicated team of qualified teachers and support staff guiding students across Classes 8, 9, and 10 (Kannada Medium).';
  }

  if (/student|enrollment|boys|girls|class\s*(8|9|10)|category|sc|st|total|छात्र|ವಿದ್ಯಾರ್ಥಿ/.test(q)) {
    return `**School Enrollment — 2026–2027 (Verified Record)**\n\n| Metric | Count |\n|---|---|\n| **Total Students** | **110** |\n| Boys | 57 |\n| Girls | 53 |\n| Class 8 | 43 |\n| Class 9 | 30 |\n| Class 10 | 37 (18 Boys, 19 Girls) |\n\n**Category Breakdown:** SC: 47 · ST: 16 · CAT-1: 4 · 2A: 7 · 2B: 8 · 3A: 3 · 3B: 25\n\nWould you like to know about our faculty or SSLC results?`;
  }

  if (/result|sslc|pass|marks|exam|परिक्षा|ಫಲಿತಾಂಶ/.test(q)) {
    const results = portalData?.academicResults ?? [];
    if (results.length > 0) {
      const lines = results
        .slice(0, 5)
        .map((r) => {
          const yr = String(r.academicYear ?? r.year ?? 'Academic Year');
          const pct = r.overallPassPercentage ?? r.passPercentage ?? '';
          const note = cleanText(r.achievementsNote ?? r.shortDescription ?? r.summary, 280);
          return `- **${yr}**: ${pct ? `${pct}% Overall Pass Rate` : 'Featured Result'}${r.distinctionCount ? ` (${String(r.distinctionCount)} Distinctions)` : ''}${note ? `\n  ${note}` : ''}`;
        })
        .join('\n');
      return `**SSLC Academic Results Highlights**\n\n${lines}\n\nFor official upcoming board exam schedules, please check the Karnataka SSLC (KSEAB) portal or contact the school office.`;
    }
  }

  if (/event|gallery|photo|program|celebration|कार्यक्रम|ಕಾರ್ಯಕ್ರಮ/.test(q)) {
    const events = portalData?.events ?? [];
    if (events.length > 0) {
      const lines = events
        .slice(0, 8)
        .map((e) => `- **${String(e.title ?? 'School Event')}** (${String(e.eventDate ?? '')}): ${cleanText(e.description, 200) ?? ''}`)
        .join('\n');
      return `**School Events & Highlights**\n\n${lines}`;
    }
  }

  if (/why|choose|special|about\s*school|admission|address|contact|phone|email|विशेष|ಶಾಲೆ/.test(q)) {
    const info = portalData?.collegeInfo ?? {};
    const address = cleanText(info.address, 200) ?? 'Ranjol Kheni, Tq & Dist. Bidar, Karnataka';
    const phone = cleanText(info.phone, 40);
    const email = cleanText(info.email, 120);
    return `**Government High School Ranjolkheni (Bidar District, Karnataka)**\n\n- **Classes & Medium:** Secondary Education (8th, 9th & 10th), Kannada Medium, Co-Educational Day School\n- **Management:** Department of Education, Government of Karnataka\n- **Enrollment (2026–2027):** 110 students mentored by experienced faculty\n- **Address:** ${address}${phone ? `\n- **Office Phone:** ${phone}` : ''}${email ? `\n- **Office Email:** ${email}` : ''}\n- **Why Parents Choose Us:** Dedicated teachers, focused SSLC preparation, sports & cultural development, and accessible quality education.`;
  }

  if (quotaExhausted) {
    return '⚠️ **Live AI service is currently busy due to API rate/quota limits (429).**\n\nI can still help immediately with verified **Government High School Ranjolkheni** records—try asking:\n- **Any teacher’s name** (for full biodata & experience)\n- **Total Students & Class-wise Enrollment (2026–2027)**\n- **Teachers & Subjects Directory**\n- **SSLC Results & School Events**';
  }

  return 'Namaste! Welcome to **Government High School Ranjolkheni** (Bidar District, Karnataka). We offer secondary education for **Classes 8, 9, and 10** (110 students enrolled in 2026–2027). Ask me about any teacher’s biodata, subjects, student stats, events, or SSLC highlights!';
}

export interface ModelAttempt {
  apiKey: string;
  model: string;
  withSearch: boolean;
}

export class AttemptCooldownTracker {
  private readonly cooldowns = new Map<string, number>();
  private readonly latencies = new Map<string, number>();

  private keyFor(attempt: ModelAttempt): string {
    return `${attempt.apiKey}:${attempt.model}:${attempt.withSearch ? '1' : '0'}`;
  }

  isCoolingDown(attempt: ModelAttempt, now = Date.now()): boolean {
    const until = this.cooldowns.get(this.keyFor(attempt));
    if (!until) return false;
    if (now >= until) {
      this.cooldowns.delete(this.keyFor(attempt));
      return false;
    }
    return true;
  }

  recordSuccess(attempt: ModelAttempt, latencyMs: number): void {
    const k = this.keyFor(attempt);
    const prev = this.latencies.get(k);
    this.latencies.set(k, prev === undefined ? latencyMs : Math.round(prev * 0.6 + latencyMs * 0.4));
    this.cooldowns.delete(k);
  }

  getLatency(attempt: ModelAttempt): number {
    return this.latencies.get(this.keyFor(attempt)) ?? Number.MAX_SAFE_INTEGER;
  }

  markFailure(attempt: ModelAttempt, err: unknown, now = Date.now()): void {
    const ttlMs = isInvalidKeyOrAuthError(err)
      ? 60 * 60_000
      : isQuotaOrRateLimitError(err)
        ? 5 * 60_000
        : 2 * 60_000;
    this.cooldowns.set(this.keyFor(attempt), now + ttlMs);
  }
}

export function buildModelAttempts(
  candidateKeys: string[],
  useWebSearch: boolean,
  cooldownTracker?: AttemptCooldownTracker,
  now = Date.now()
): ModelAttempt[] {
  const candidates: ModelAttempt[] = [];

  if (useWebSearch) {
    for (const apiKey of candidateKeys) {
      candidates.push({ apiKey, model: 'gemini-3.5-flash-lite', withSearch: true });
      candidates.push({ apiKey, model: 'gemini-helium', withSearch: true });
    }
  }

  const nonSearchFlash: ModelAttempt[] = candidateKeys.map((apiKey) => ({
    apiKey,
    model: 'gemini-3.5-flash-lite',
    withSearch: false,
  }));
  const nonSearchHelium: ModelAttempt[] = candidateKeys.map((apiKey) => ({
    apiKey,
    model: 'gemini-helium',
    withSearch: false,
  }));

  if (cooldownTracker) {
    nonSearchFlash.sort((a, b) => cooldownTracker.getLatency(a) - cooldownTracker.getLatency(b));
    nonSearchHelium.sort((a, b) => cooldownTracker.getLatency(a) - cooldownTracker.getLatency(b));
  }

  candidates.push(...nonSearchFlash, ...nonSearchHelium);

  if (!cooldownTracker) return candidates;
  const active = candidates.filter((c) => !cooldownTracker.isCoolingDown(c, now));
  return active.length > 0 ? active : candidates.slice(0, 2);
}

