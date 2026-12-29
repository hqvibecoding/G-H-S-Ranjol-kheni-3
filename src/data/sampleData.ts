import type {
  AcademicResult,
  AchievementPhoto,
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

export const ASSET_IMAGES = {
  campusHero: '/src/assets/images/ghs_campus_hero_1798451409808.jpg',
  facultyDean: '/src/assets/images/faculty_senior_dean_1797597001695.jpg',
  facultyScience: '/src/assets/images/faculty_science_chair_1797597003134.jpg',
  facultyCommerce: '/src/assets/images/faculty_commerce_prof_1797613177353.jpg',
  facultyChem: '/src/assets/images/faculty_chem_ms_1797613177250.jpg',
  facultyMath: '/src/assets/images/faculty_math_mr_1797613177344.jpg',
  eventConvocation: '/src/assets/images/event_annual_convocation_1797597003841.jpg',
  sportsTrophy: '/src/assets/images/sports_championship_trophy_1797597003004.jpg',
  studentGraduate: '/src/assets/images/student_graduate_portrait_1797597004712.jpg',
  studentBoyOne: '/src/assets/images/student_boy_one_1797613178104.jpg',
  studentGirlOne: '/src/assets/images/student_girl_one_1797613178497.jpg',
  studentBoyTwo: '/src/assets/images/student_boy_two_1797613178534.jpg',
  drawingPencil: '/src/assets/images/drawing_pencil_sketch_1798539689477.jpg',
  drawingWatercolor: '/src/assets/images/drawing_watercolor_nature_1798539689107.jpg',
  achievementScience: '/src/assets/images/achievement_science_award_1798539690621.jpg',
  achievementTrophies: '/src/assets/images/achievement_academic_trophy_1798539692052.jpg',
};

export const SAMPLE_COLLEGE_INFO: CollegeInfo = {
  id: 'main',
  name: 'GOVT High School',
  shortName: 'GOVT High School',
  tagline:
    'A living digital archive dedicated to celebrating the students, mentors, achievements, and shared legacy of G H S High School, Ranjol Kheni, Bidar.',
  establishedYear: 1971,
  about:
    'G H S High School, Ranjol Kheni, Tq & Dist. Bidar is committed to disciplined scholarship, character building, athletics, and community pride. This digital portal preserves our faculty directory, events, sports honors, results, videos, and school milestones.',
  address: 'Ranjol Kheni, Tq & Dist. Bidar, Karnataka',
  email: 'manjunathanr123456@gmail.com',
  phone: '+91 97413 10692',
  heroImageUrl: ASSET_IMAGES.campusHero,
  heroImages: [
    ASSET_IMAGES.campusHero,
    ASSET_IMAGES.eventConvocation,
    ASSET_IMAGES.sportsTrophy,
    ASSET_IMAGES.studentGraduate,
    ASSET_IMAGES.facultyScience,
    ASSET_IMAGES.facultyDean,
  ],
  websiteUrl: 'https://ghshighschool-ranjolkheni.edu',
  instagramUrl: 'https://instagram.com',
  linkedinUrl: 'https://linkedin.com',
  youtubeUrl: 'https://youtube.com',
  cloudinaryCloudName: '',
  cloudinaryUploadPreset: '',
  isSamplePreview: true,
};

export const SAMPLE_FACULTY: FacultyMember[] = [
  {
    id: 'fac_01',
    fullName: 'Dr. Arvind Deshmukh',
    subject: 'Postcolonial & World Literature',
    department: 'Humanities & English',
    teachingLevel: 'High School',
    shortIntro:
      'Dean of Humanities guiding critical reading seminars, student journalism, and inter-school literary symposia for over two decades.',
    qualifications: 'Ph.D. in English Literature, M.A. (Hons), B.Ed.',
    degreesAndCerts: [
      'Ph.D. in Comparative Literature',
      'M.A. English Literature (First Class)',
      'Cambridge Academic Mentorship Certificate',
    ],
    experienceYears: 24,
    achievements:
      'Authored 14 peer-reviewed monographs on modernist prose; mentored 18 State Debate Championship finalists.',
    achievementPhotos: [
      ASSET_IMAGES.eventConvocation,
      ASSET_IMAGES.campusHero,
      ASSET_IMAGES.sportsTrophy,
    ],
    verifiedDetails:
      'Sample preview profile · Faculty Chair since 2011 · Office hours: Mon–Fri 11:00–13:00.',
    photoUrl: ASSET_IMAGES.facultyDean,
    portraitTheme: 'slate-lapis',
    displayOrder: 1,
    isSample: true,
  },
  {
    id: 'fac_02',
    fullName: 'Dr. Eleanor Vance',
    subject: 'Physics & General Science',
    department: 'Department of Science',
    teachingLevel: 'High School',
    shortIntro:
      'Chairperson of Physical Sciences leading the school science club, experimental optics lab, and Olympiad preparation.',
    qualifications: 'Ph.D. in Theoretical Physics, M.Sc. Physics',
    degreesAndCerts: [
      'Ph.D. Theoretical Astrophysics',
      'M.Sc. Physics (Gold Medalist)',
      'National STEM Curriculum Fellow',
    ],
    experienceYears: 17,
    achievements:
      'Guided 32 senior students to National Science Olympiad merit rankings and established the campus photonics bench.',
    achievementPhotos: [
      ASSET_IMAGES.sportsTrophy,
      ASSET_IMAGES.eventConvocation,
    ],
    verifiedDetails:
      'Sample preview profile · Head of Physical Sciences · Laboratory Block B.',
    photoUrl: ASSET_IMAGES.facultyScience,
    portraitTheme: 'ivory-blue',
    displayOrder: 2,
    isSample: true,
  },
  {
    id: 'fac_hr_01',
    fullName: 'Mrs. Kavita Rao',
    subject: 'Human Resources & Administration',
    department: 'HR & Staff Office',
    teachingLevel: 'HR',
    shortIntro:
      'Oversees faculty onboarding, staff welfare, attendance coordination, and transparent institutional administration.',
    qualifications: 'M.B.A. (HR Management), B.Com.',
    degreesAndCerts: [
      'M.B.A. Human Resource Management',
      'Certified School Administration Officer',
    ],
    experienceYears: 12,
    achievements:
      'Digitized school staff records and streamlined parent-office coordination across academic terms.',
    verifiedDetails:
      'Sample preview profile · HR & Office Administration · Mon–Sat 09:30–16:00.',
    photoUrl: ASSET_IMAGES.facultyChem,
    portraitTheme: 'mist-cobalt',
    displayOrder: 3,
    isSample: true,
  },
  {
    id: 'fac_peon_01',
    fullName: 'Mr. Ramesh Naik',
    subject: 'Campus Operations & Support',
    department: 'Administrative Support Staff',
    teachingLevel: 'Peon',
    shortIntro:
      'Ensures smooth daily office assistance, examination hall readiness, mail handling, and welcoming campus hospitality.',
    qualifications: 'S.S.L.C., Institutional Service Commendation',
    degreesAndCerts: [
      '15+ Years Dedicated School Service',
      'Campus Safety & Operations Training',
    ],
    experienceYears: 15,
    achievements:
      'Honored for punctuality, reliability, and unwavering support during annual board exams and school events.',
    verifiedDetails:
      'Sample preview profile · Senior Peon & Campus Support.',
    photoUrl: ASSET_IMAGES.facultyMath,
    portraitTheme: 'silver-navy',
    displayOrder: 4,
    isSample: true,
  },
  {
    id: 'fac_03',
    fullName: 'Prof. Raghavendra Kulkarni',
    subject: 'Mathematics & Statistics',
    department: 'High School Mathematics',
    teachingLevel: 'High School',
    shortIntro:
      'Connects foundational mathematical rigor with real-world problem solving and SSLC board examination mentoring.',
    qualifications: 'M.Sc. Mathematics, B.Ed.',
    degreesAndCerts: [
      'Master of Science (Distinction)',
      'Certified High School Educator',
    ],
    experienceYears: 19,
    achievements:
      'Achieved 99%+ pass rate across six consecutive academic years in High School mathematics.',
    verifiedDetails:
      'Sample preview profile · Senior Mathematics Faculty · Academic Wing East.',
    photoUrl: ASSET_IMAGES.facultyCommerce,
    portraitTheme: 'silver-navy',
    displayOrder: 5,
    isSample: true,
  },
  {
    id: 'fac_04',
    fullName: 'Ms. Nandini Iyer',
    subject: 'Chemistry & Biology',
    department: 'High School Science',
    teachingLevel: 'High School',
    shortIntro:
      'Transforms complex lab experiments into engaging discoveries with practical, student-friendly science lessons.',
    qualifications: 'M.Sc. Organic Chemistry, B.Ed., NET Qualified',
    degreesAndCerts: [
      'M.Sc. Organic Chemistry',
      'UGC-NET Lectureship',
      'Green Lab Safety Certification',
    ],
    experienceYears: 13,
    achievements:
      'Published 9 pedagogy guides on sustainable high-school lab titration and mentored Regional Science Fair winners.',
    verifiedDetails:
      'Sample preview profile · Science Wing Lab Coordinator · Verified faculty record.',
    photoUrl: ASSET_IMAGES.facultyChem,
    portraitTheme: 'mist-cobalt',
    displayOrder: 6,
    isSample: true,
  },
  {
    id: 'fac_05',
    fullName: 'Mr. Thomas Mathew',
    subject: 'Pure & Applied Mathematics',
    department: 'Mathematics & Computing',
    teachingLevel: 'High School',
    shortIntro:
      'Known for crystal-clear geometric intuition and cultivating fearless problem-solving across algebra and geometry.',
    qualifications: 'M.Sc. Mathematics, B.Ed.',
    degreesAndCerts: [
      'M.Sc. Pure Mathematics',
      'Bachelor of Education',
      'Regional Mathematics Olympiad Coach',
    ],
    experienceYears: 16,
    achievements:
      'Coached 4 consecutive High School cohorts to zero-failure board mathematics scores and 64 distinctions.',
    verifiedDetails:
      'Sample preview profile · High School Mathematics Lead.',
    photoUrl: ASSET_IMAGES.facultyMath,
    portraitTheme: 'pearl-indigo',
    displayOrder: 7,
    isSample: true,
  },
  {
    id: 'fac_06',
    fullName: 'Mrs. Priya Malhotra',
    subject: 'English & Social Studies',
    department: 'High School Humanities',
    teachingLevel: 'High School',
    shortIntro:
      'Nurtures strong communication, essay writing, and civic awareness across senior High School classrooms.',
    qualifications: 'M.A. English, B.Ed.',
    degreesAndCerts: [
      'M.A. English Literature',
      'B.Ed. Secondary Education',
    ],
    experienceYears: 15,
    achievements:
      'Designed the school Reading Pavilion program encouraging daily reading habits.',
    verifiedDetails:
      'Sample preview profile · High School Coordinator.',
    photoUrl: ASSET_IMAGES.facultyScience,
    portraitTheme: 'warm-slate',
    displayOrder: 8,
    isSample: true,
  },
  {
    id: 'fac_07',
    fullName: 'Prof. Siddharth Banerjee',
    subject: 'Macroeconomics & Statistical Methods',
    department: 'School of Commerce',
    teachingLevel: 'Commerce',
    shortIntro:
      'Guides senior scholars in empirical policy analysis, econometric modeling, and collegiate quiz competitions.',
    qualifications: 'M.Phil. Economics, M.A. Economics',
    degreesAndCerts: [
      'M.Phil. Development Economics',
      'M.A. Quantitative Economics',
      'Data Literacy Pedagogy Fellow',
    ],
    experienceYears: 12,
    achievements:
      'Mentored inter-collegiate Economics Conclave first-prize paper presenters in 2024 and 2025.',
    verifiedDetails: 'Sample preview profile · Commerce & Economics Faculty.',
    photoUrl: ASSET_IMAGES.facultyDean,
    portraitTheme: 'ice-steel',
    displayOrder: 7,
    isSample: true,
  },
  {
    id: 'fac_08',
    fullName: 'Dr. Farida Qureshi',
    subject: 'Modern History & Political Thought',
    department: 'Social Sciences',
    teachingLevel: 'Arts',
    shortIntro:
      'Brings archival primary sources and Model United Nations diplomacy into vivid classroom debate.',
    qualifications: 'Ph.D. Modern History, M.A., B.Ed.',
    degreesAndCerts: [
      'Ph.D. Constitutional History',
      'M.A. History (University Rank 2)',
      'Civic Education Fellow',
    ],
    experienceYears: 18,
    achievements:
      'Established the G H S High School Oral History Archive preserving alumni testimonials since 1971.',
    verifiedDetails: 'Sample preview profile · Arts & Civics Lead.',
    photoUrl: ASSET_IMAGES.facultyChem,
    portraitTheme: 'cloud-lapis',
    displayOrder: 8,
    isSample: true,
  },
  {
    id: 'fac_09',
    fullName: 'Ms. Ananya Chatterjee',
    subject: 'Integrated Sciences & Robotics',
    department: 'Middle School STEM',
    teachingLevel: 'Middle School',
    shortIntro:
      'Bridges Middle School curiosity with hands-on sensor circuits, ecological inquiry, and scientific sketching.',
    qualifications: 'M.Sc. Biotechnology, B.Ed.',
    degreesAndCerts: [
      'M.Sc. Biotechnology',
      'STEM Maker Educator Certification',
      'B.Ed. Science Education',
    ],
    experienceYears: 9,
    achievements:
      'Led the Middle School Makerspace team to Best Prototype honors at the District Junior Tech Expo.',
    verifiedDetails: 'Sample preview profile · Middle School Science Advisor.',
    photoUrl: ASSET_IMAGES.studentGirlOne,
    portraitTheme: 'silver-teal',
    displayOrder: 9,
    isSample: true,
  },
  {
    id: 'fac_10',
    fullName: 'Mr. Vikramaditya Nair',
    subject: 'Computer Science & Algorithmic Thinking',
    department: 'Mathematics & Computing',
    teachingLevel: 'High School',
    shortIntro:
      'Mentors senior students in structured programming, web architecture, and ethical computing.',
    qualifications: 'M.Tech. Computer Science, B.Ed.',
    degreesAndCerts: [
      'M.Tech. Software Systems',
      'B.Ed. Instructional Technology',
      'Open Source Education Mentor',
    ],
    experienceYears: 11,
    achievements:
      'Faculty mentor for the Graduating Class of 2026 Digital Legacy Portal initiative.',
    verifiedDetails: 'Sample preview profile · Computing Lab Supervisor.',
    photoUrl: ASSET_IMAGES.facultyMath,
    portraitTheme: 'frost-cobalt',
    displayOrder: 10,
    isSample: true,
  },
  {
    id: 'fac_11',
    fullName: 'Mrs. Clara D’Souza',
    subject: 'Fine Arts, Design & Visual Heritage',
    department: 'Performing & Visual Arts',
    teachingLevel: 'Middle School',
    shortIntro:
      'Cultivates observational drawing, architectural sketching, and Annual Day stage curation.',
    qualifications: 'M.F.A. Painting & Printmaking, B.F.A.',
    degreesAndCerts: [
      'Master of Fine Arts (Distinction)',
      'Diploma in Art Conservation',
    ],
    experienceYears: 14,
    achievements:
      'Curated five consecutive Annual Heritage Exhibitions showcasing over 400 student works.',
    verifiedDetails: 'Sample preview profile · Visual Arts Studio.',
    photoUrl: ASSET_IMAGES.facultyScience,
    portraitTheme: 'alabaster-rose',
    displayOrder: 11,
    isSample: true,
  },
  {
    id: 'fac_12',
    fullName: 'Mr. Harishchandra Joshi',
    subject: 'Primary Numeracy & Creative Reasoning',
    department: 'Primary & Foundation Wing',
    teachingLevel: 'Primary',
    shortIntro:
      'Makes early mathematics joyful using origami geometry, rhythm games, and visual puzzles.',
    qualifications: 'B.Sc. Mathematics, B.Ed., D.El.Ed.',
    degreesAndCerts: [
      'B.Sc. Mathematics',
      'Diploma in Elementary Education',
      'Play-Based Numeracy Specialist',
    ],
    experienceYears: 10,
    achievements:
      'Recognized for 100% foundational numeracy mastery across Grade 4 and Grade 5 cohorts.',
    verifiedDetails: 'Sample preview profile · Primary Mathematics Faculty.',
    photoUrl: ASSET_IMAGES.facultyCommerce,
    portraitTheme: 'slate-lapis',
    displayOrder: 12,
    isSample: true,
  },
];

export const SAMPLE_ACADEMIC_RESULTS: AcademicResult[] = [
  {
    id: 'acad_2022_23',
    academicYear: '2022-2023',
    overallPassPercentage: 96.4,
    sciencePassPercentage: 97.2,
    commercePassPercentage: 96.1,
    artsPassPercentage: 95.8,
    distinctionCount: 134,
    topScoreSummary: '98.2% Highest Aggregate (Science)',
    achievementsNote:
      '134 Distinction scholars across senior board examinations with zero drop in Science practical honors.',
    bannerImageUrl: ASSET_IMAGES.campusHero,
    shortDescription:
      '96.4% overall pass rate with 134 distinction scholars leading Science, Commerce, and Arts.',
    isCurrent: false,
    isSample: true,
  },
  {
    id: 'acad_2023_24',
    academicYear: '2023-2024',
    overallPassPercentage: 97.2,
    sciencePassPercentage: 98.1,
    commercePassPercentage: 97.0,
    artsPassPercentage: 96.4,
    distinctionCount: 149,
    topScoreSummary: '98.6% Highest Aggregate (Commerce)',
    achievementsNote:
      '149 Distinctions and 14 regional merit certificates across Physics, Accountancy, and Literature.',
    bannerImageUrl: ASSET_IMAGES.sportsTrophy,
    shortDescription:
      '97.2% overall pass rate featuring 149 distinctions and 14 regional subject merit honors.',
    isCurrent: false,
    isSample: true,
  },
  {
    id: 'acad_2024_25',
    academicYear: '2024-2025',
    overallPassPercentage: 98.1,
    sciencePassPercentage: 98.9,
    commercePassPercentage: 98.0,
    artsPassPercentage: 97.3,
    distinctionCount: 164,
    topScoreSummary: '99.0% Highest Aggregate (Science)',
    achievementsNote:
      'Highest five-year Commerce pass ratio alongside 164 distinction honors across all three streams.',
    bannerImageUrl: ASSET_IMAGES.studentGraduate,
    shortDescription:
      '98.1% overall pass rate with our highest Commerce ratio and 164 distinction achievers.',
    isCurrent: false,
    isSample: true,
  },
  {
    id: 'acad_2025_26',
    academicYear: '2025-2026',
    overallPassPercentage: 98.8,
    sciencePassPercentage: 99.4,
    commercePassPercentage: 98.6,
    artsPassPercentage: 98.2,
    distinctionCount: 186,
    topScoreSummary: '99.4% Highest Aggregate · 186 Distinctions',
    achievementsNote:
      'Record institutional performance in the 2025–2026 cohort: 99.4% Science pass rate, 98.6% Commerce, 98.2% Arts, and 27 State Merit Scholarship recipients.',
    bannerImageUrl: ASSET_IMAGES.eventConvocation,
    shortDescription:
      'Record 98.8% pass rate with 186 distinctions and 27 State Merit Scholarship winners.',
    isCurrent: true,
    isSample: true,
  },
];

export const SAMPLE_EVENT_CATEGORIES: EventCategory[] = [
  { id: 'cat_1', name: 'Independence Day', displayOrder: 1 },
  { id: 'cat_2', name: 'Republic Day', displayOrder: 2 },
  { id: 'cat_3', name: 'Annual Day', displayOrder: 3 },
  { id: 'cat_4', name: 'Cultural Events', displayOrder: 4 },
  { id: 'cat_5', name: 'Farewell', displayOrder: 5 },
  { id: 'cat_6', name: 'Other College Events', displayOrder: 6 },
];

export const SAMPLE_EVENTS: CollegeEvent[] = [
  {
    id: 'evt_annual_day',
    title: '55th Annual Day & Convocation',
    category: 'Annual Day',
    eventDate: '2026-02-14',
    description:
      'Honoring graduating distinction scholars, faculty service awards, and orchestral performances in the Main Auditorium.',
    coverImageUrl: ASSET_IMAGES.eventConvocation,
    galleryImages: [
      ASSET_IMAGES.eventConvocation,
      ASSET_IMAGES.campusHero,
      ASSET_IMAGES.studentGraduate,
      ASSET_IMAGES.facultyDean,
      ASSET_IMAGES.sportsTrophy,
    ],
    isSample: true,
  },
  {
    id: 'evt_independence',
    title: '79th Independence Day Parade',
    category: 'Independence Day',
    eventDate: '2025-08-15',
    description:
      'Tricolor flag hoisting on the Heritage Lawn, NCC guard of honor, and patriotic choral recital by senior students.',
    coverImageUrl: ASSET_IMAGES.campusHero,
    galleryImages: [
      ASSET_IMAGES.campusHero,
      ASSET_IMAGES.eventConvocation,
      ASSET_IMAGES.sportsTrophy,
      ASSET_IMAGES.studentGraduate,
      ASSET_IMAGES.facultyScience,
    ],
    isSample: true,
  },
  {
    id: 'evt_farewell',
    title: 'Class of 2026 Farewell Legacy',
    category: 'Farewell',
    eventDate: '2026-03-08',
    description:
      'Candlelight legacy walk across the colonnade, memory wall unveiling, and dedication of this Digital Legacy Portal.',
    coverImageUrl: ASSET_IMAGES.studentGraduate,
    galleryImages: [
      ASSET_IMAGES.studentGraduate,
      ASSET_IMAGES.campusHero,
      ASSET_IMAGES.eventConvocation,
      ASSET_IMAGES.facultyDean,
      ASSET_IMAGES.facultyScience,
    ],
    isSample: true,
  },
];

export const SAMPLE_SPORTS: SportsAchievement[] = [
  {
    id: 'spt_01',
    category: 'Athletics',
    playerName: 'Kabir Sengupta',
    competitionName: 'State Inter-Collegiate Track & Field Meet',
    level: 'State',
    rank: '1st Place · Gold Medal (400m)',
    year: '2026',
    course: 'II PUC Science',
    playerPhotoUrl: ASSET_IMAGES.studentBoyOne,
    awardPhotoUrl: ASSET_IMAGES.sportsTrophy,
    verifiedDetails:
      'Sample preview record · Clocked 48.42s in the 400m final and anchored the 4x400m relay quartet.',
    isSample: true,
  },
  {
    id: 'spt_02',
    category: 'Chess',
    playerName: 'Devansh Patwardhan',
    competitionName: 'State Collegiate Classical Chess Open',
    level: 'State',
    rank: '2nd Place · Silver Medal',
    year: '2025',
    course: 'II PUC Commerce',
    playerPhotoUrl: ASSET_IMAGES.studentBoyTwo,
    awardPhotoUrl: ASSET_IMAGES.sportsTrophy,
    verifiedDetails:
      'Sample preview record · Scored 7.5/9 rounds against rated university players across the state.',
    isSample: true,
  },
  {
    id: 'spt_03',
    category: 'Cricket',
    playerName: 'G H S Senior XI',
    competitionName: 'Inter-Collegiate Heritage Shield',
    level: 'Inter-Collegiate',
    rank: '3rd Place · Bronze Shield',
    year: '2025',
    course: 'Senior Varsity Squad',
    playerPhotoUrl: ASSET_IMAGES.sportsTrophy,
    awardPhotoUrl: ASSET_IMAGES.sportsTrophy,
    verifiedDetails:
      'Sample preview record · Secured third place podium finish among 24 participating colleges.',
    isSample: true,
  },
  {
    id: 'spt_04',
    category: 'Badminton',
    playerName: 'Rhea Deshpande',
    competitionName: 'District Senior Singles Championship',
    level: 'District',
    rank: '4th Place · District Finalist',
    year: '2025',
    course: 'I PUC Science',
    playerPhotoUrl: ASSET_IMAGES.studentGirlOne,
    awardPhotoUrl: ASSET_IMAGES.sportsTrophy,
    verifiedDetails:
      'Sample preview record · Advanced undefeated through three knockout rounds to finish 4th overall.',
    isSample: true,
  },
  {
    id: 'spt_05',
    category: 'Basketball',
    playerName: "G H S Women's Varsity",
    competitionName: 'Regional Collegiate Invitational Cup',
    level: 'Inter-Collegiate',
    rank: '5th Place · Regional Semi-Finalist',
    year: '2026',
    course: 'Degree & PUC Squad',
    playerPhotoUrl: ASSET_IMAGES.studentBoyTwo,
    awardPhotoUrl: ASSET_IMAGES.sportsTrophy,
    verifiedDetails:
      'Sample preview record · Captained by Tara Menon; top-five finish in the regional collegiate league.',
    isSample: true,
  },
  {
    id: 'spt_06',
    category: 'Swimming',
    playerName: 'Zoya Merchant',
    competitionName: 'District Aquatic Meet — 200m Freestyle',
    level: 'District',
    rank: '6th Place · Aquatic Finalist',
    year: '2026',
    course: 'II PUC Arts',
    playerPhotoUrl: ASSET_IMAGES.studentGirlOne,
    awardPhotoUrl: ASSET_IMAGES.sportsTrophy,
    verifiedDetails:
      'Sample preview record · Clocked personal best in the 200m Freestyle championship final.',
    isSample: true,
  },
];

export const SAMPLE_VIDEOS: CollegeVideo[] = [
  {
    id: 'vid_annual_day',
    title: '55th Annual Day & Convocation Highlights',
    eventName: 'Annual Day',
    videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    thumbnailUrl: ASSET_IMAGES.eventConvocation,
    description:
      'Full stage highlights from the convocation ceremony, orchestral ensemble, and student awards night.',
    year: '2026',
    displayOrder: 1,
    isSample: true,
  },
  {
    id: 'vid_sports_meet',
    title: 'Inter-Collegiate Sports Meet Aftermovie',
    eventName: 'Sports Day',
    videoUrl: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
    thumbnailUrl: ASSET_IMAGES.sportsTrophy,
    description:
      'Track finals, relay victories, and championship trophy celebrations across the athletic stadium.',
    year: '2025',
    displayOrder: 2,
    isSample: true,
  },
  {
    id: 'vid_campus_tour',
    title: 'Heritage Campus Film & Farewell Walk',
    eventName: 'Campus & Farewell',
    videoUrl: 'https://www.youtube.com/watch?v=ScMzIvxBSi4',
    thumbnailUrl: ASSET_IMAGES.campusHero,
    description:
      'A cinematic walkthrough of the limestone colonnade, laboratories, library, and Class of 2026 farewell.',
    year: '2026',
    displayOrder: 3,
    isSample: true,
  },
];

export const SAMPLE_STUDENTS: StudentMemory[] = [
  {
    id: 'stu_01',
    fullName: 'Aadhya Krishnan',
    batchYear: '2026',
    stream: 'Science',
    motivationalMessage:
      'Stay endlessly curious, ask brave questions in every lab, and remember that kindness outlasts every grade.',
    photoUrl: ASSET_IMAGES.studentGraduate,
    portraitTheme: 'ivory-blue',
    consentConfirmed: true,
    isSample: true,
  },
  {
    id: 'stu_02',
    fullName: 'Vivaan Kapoor',
    batchYear: '2026',
    stream: 'Commerce',
    motivationalMessage:
      'Build things that outlive your résumé. The friendships forged along these colonnades are our truest capital.',
    photoUrl: ASSET_IMAGES.studentBoyOne,
    portraitTheme: 'slate-lapis',
    consentConfirmed: true,
    isSample: true,
  },
  {
    id: 'stu_03',
    fullName: 'Meera Nambiar',
    batchYear: '2026',
    stream: 'Arts',
    motivationalMessage:
      'Let literature teach you empathy and let history anchor your courage whenever the road ahead feels uncharted.',
    photoUrl: ASSET_IMAGES.studentGirlOne,
    portraitTheme: 'mist-cobalt',
    consentConfirmed: true,
    isSample: true,
  },
  {
    id: 'stu_04',
    fullName: 'Rohan Kulkarni',
    batchYear: '2026',
    stream: 'Science',
    motivationalMessage:
      'Every late evening solving calculus problems together became a memory I will carry into every university hall.',
    photoUrl: ASSET_IMAGES.studentBoyTwo,
    portraitTheme: 'silver-navy',
    consentConfirmed: true,
    isSample: true,
  },
  {
    id: 'stu_05',
    fullName: 'Ishita Sen',
    batchYear: '2026',
    stream: 'Commerce',
    motivationalMessage:
      'Lead quietly, verify your facts, and never miss a sunrise over the Heritage Lawn before morning assembly.',
    photoUrl: ASSET_IMAGES.facultyChem,
    portraitTheme: 'pearl-indigo',
    consentConfirmed: true,
    isSample: true,
  },
  {
    id: 'stu_06',
    fullName: 'Arjun Subramanian',
    batchYear: '2026',
    stream: 'Science',
    motivationalMessage:
      'To the batches arriving after us: leave the campus warmer, wiser, and more generous than you found it.',
    photoUrl: ASSET_IMAGES.studentBoyOne,
    portraitTheme: 'ice-steel',
    consentConfirmed: true,
    isSample: true,
  },
  {
    id: 'stu_07',
    fullName: 'Sanya Mirza-Rao',
    batchYear: '2026',
    stream: 'Arts',
    motivationalMessage:
      'Our voices learned clarity on this auditorium stage; carry that confidence wherever your craft takes you.',
    photoUrl: ASSET_IMAGES.studentGraduate,
    portraitTheme: 'alabaster-rose',
    consentConfirmed: true,
    isSample: true,
  },
  {
    id: 'stu_08',
    fullName: 'Karanveer Gill',
    batchYear: '2025',
    stream: 'Commerce',
    motivationalMessage:
      'From the track field to the library reading tables, every hour here taught us discipline with joy.',
    photoUrl: ASSET_IMAGES.studentBoyTwo,
    portraitTheme: 'cloud-lapis',
    consentConfirmed: true,
    isSample: true,
  },
  {
    id: 'stu_09',
    fullName: 'Niharika Joshi',
    batchYear: '2025',
    stream: 'Science',
    motivationalMessage:
      'Thank you to every mentor who saw potential in us long before we saw it in ourselves.',
    photoUrl: ASSET_IMAGES.studentGirlOne,
    portraitTheme: 'warm-slate',
    consentConfirmed: true,
    isSample: true,
  },
];

export const SAMPLE_TIMELINE: TimelineMilestone[] = [
  {
    id: 'tl_1971',
    year: '1971',
    title: 'Foundation of the Heritage Campus',
    category: 'Establishment',
    description:
      'Established with three foundational classrooms and an inaugural cohort of 94 students committed to accessible academic excellence.',
    sortYear: 1971,
    isSample: true,
  },
  {
    id: 'tl_1986',
    year: '1986',
    title: 'Inauguration of Science & Library Wing',
    category: 'Infrastructure',
    description:
      'Completed the limestone colonnade, central reading library of 18,000 volumes, and dedicated Physics and Chemistry laboratories.',
    sortYear: 1986,
    isSample: true,
  },
  {
    id: 'tl_1999',
    year: '1999',
    title: 'State Center for Academic Distinction',
    category: 'Academic',
    description:
      'Recorded our first 100% senior cohort pass milestone and established annual merit scholarships across Science, Commerce, and Arts.',
    sortYear: 1999,
    isSample: true,
  },
  {
    id: 'tl_2014',
    year: '2014',
    title: 'Synthetic Athletic Track & Auditorium',
    category: 'Infrastructure',
    description:
      'Opened the 400m collegiate athletic track and the 750-seat Acoustic Auditorium hosting regional symposia and cultural festivals.',
    sortYear: 2014,
    isSample: true,
  },
  {
    id: 'tl_2021',
    year: '2021',
    title: 'Golden Jubilee — 50 Years of Stewardship',
    category: 'Cultural',
    description:
      'Celebrated five decades of alumni across academia, public service, medicine, and engineering with a campus time capsule.',
    sortYear: 2021,
    isSample: true,
  },
  {
    id: 'tl_2026',
    year: '2026',
    title: 'Launch of the Digital College Legacy Portal',
    category: 'Milestone',
    description:
      'Created and gifted by the Graduating Class of 2026 to preserve verified faculty profiles, results, sports honors, and batch memories.',
    sortYear: 2026,
    isSample: true,
  },
];

export const SAMPLE_DRAWINGS: DrawingItem[] = [
  {
    id: 'drw_01',
    title: 'Heritage School Courtyard in Morning Light',
    mediaType: 'image',
    mediaUrl: ASSET_IMAGES.drawingPencil,
    artistName: 'Kiran Patel',
    medium: 'Charcoal & Graphite · Class 10',
    description: 'Detailed observational pencil sketch celebrating our arched school doorway and shaded neem courtyard.',
    year: '2026',
    displayOrder: 1,
    isSample: true,
  },
  {
    id: 'drw_02',
    title: 'Monsoon Morning Hills & Peacock',
    mediaType: 'image',
    mediaUrl: ASSET_IMAGES.drawingWatercolor,
    artistName: 'Kavya Nair',
    medium: 'Watercolor on Paper · Class 9',
    description: 'Layered watercolor landscape inspired by the green monsoon hills and morning skies around Bidar.',
    year: '2026',
    displayOrder: 2,
    isSample: true,
  },
  {
    id: 'drw_03',
    title: 'Campus Heritage Architecture Study',
    mediaType: 'image',
    mediaUrl: ASSET_IMAGES.campusHero,
    artistName: 'Rohan Deshmukh',
    medium: 'Fine Art Study · Class 8',
    description: 'Visual reference study captured during the annual school sketching workshop.',
    year: '2025',
    displayOrder: 3,
    isSample: true,
  },
];

export const SAMPLE_ACHIEVEMENTS: AchievementPhoto[] = [
  {
    id: 'ach_01',
    title: 'District Merit Certificates & Science Fair Honor',
    photoUrl: ASSET_IMAGES.achievementScience,
    description: 'Framed merit certificates, best all-rounder trophy, and robotics science exhibition ribbon awarded to our students.',
    year: '2026',
    displayOrder: 1,
    isSample: true,
  },
  {
    id: 'ach_02',
    title: 'Annual Academic Excellence Shields',
    photoUrl: ASSET_IMAGES.achievementTrophies,
    description: 'Gold and silver scholastic honor plaques presented at the annual recognition ceremony.',
    year: '2026',
    displayOrder: 2,
    isSample: true,
  },
  {
    id: 'ach_03',
    title: 'Championship Trophy Showcase',
    photoUrl: ASSET_IMAGES.sportsTrophy,
    description: 'Inter-school championship honors and medals earned through disciplined team effort.',
    year: '2025',
    displayOrder: 3,
    isSample: true,
  },
  {
    id: 'ach_04',
    title: 'Annual Honors Convocation Moment',
    photoUrl: ASSET_IMAGES.eventConvocation,
    description: 'Celebrating top distinction achievers on stage before parents and faculty.',
    year: '2025',
    displayOrder: 4,
    isSample: true,
  },
];

export function getSamplePortalData(): PortalData {
  return {
    collegeInfo: SAMPLE_COLLEGE_INFO,
    faculty: SAMPLE_FACULTY,
    academicResults: SAMPLE_ACADEMIC_RESULTS,
    events: SAMPLE_EVENTS,
    eventCategories: SAMPLE_EVENT_CATEGORIES,
    sports: SAMPLE_SPORTS,
    videos: SAMPLE_VIDEOS,
    drawings: SAMPLE_DRAWINGS,
    achievements: SAMPLE_ACHIEVEMENTS,
    students: SAMPLE_STUDENTS,
    timeline: SAMPLE_TIMELINE,
    isCloudInitialized: false,
  };
}

