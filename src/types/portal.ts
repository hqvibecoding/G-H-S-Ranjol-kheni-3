export type TeachingLevel =
  | 'Primary'
  | 'Middle School'
  | 'High School'
  | 'Science'
  | 'Commerce'
  | 'Arts'
  | 'HR'
  | 'Clerk'
  | 'Peon'
  | 'Cooking Staff';

export type StaffRole = 'HR' | 'High School' | 'Clerk' | 'Peon' | 'Cooking Staff';

export type SportLevel = 'District' | 'State' | 'National' | 'Inter-Collegiate';

export type TimelineCategory =
  | 'Establishment'
  | 'Academic'
  | 'Infrastructure'
  | 'Cultural'
  | 'Milestone';

export interface CollegeInfo {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  establishedYear: number;
  about: string;
  address: string;
  email: string;
  phone: string;
  heroImageUrl?: string;
  heroImages?: string[];
  websiteUrl?: string;
  instagramUrl?: string;
  linkedinUrl?: string;
  youtubeUrl?: string;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  isSamplePreview: boolean;
  updatedAt?: string;
}

export interface FacultyMember {
  id: string;
  fullName: string;
  subject: string;
  department: string;
  teachingLevel: TeachingLevel;
  shortIntro: string;
  qualifications: string;
  degreesAndCerts: string[];
  experienceYears: number;
  achievements?: string;
  achievementPhotos?: string[];
  verifiedDetails?: string;
  photoUrl?: string;
  portraitTheme?: string;
  displayOrder: number;
  isSample: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AcademicResult {
  id: string;
  academicYear: string;
  overallPassPercentage: number;
  sciencePassPercentage: number;
  commercePassPercentage: number;
  artsPassPercentage: number;
  distinctionCount: number;
  topScoreSummary: string;
  achievementsNote: string;
  bannerImageUrl?: string;
  shortDescription?: string;
  isCurrent: boolean;
  isSample: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CollegeEvent {
  id: string;
  title: string;
  category: string;
  eventDate: string;
  description: string;
  coverImageUrl?: string;
  galleryImages: string[];
  isSample: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventCategory {
  id: string;
  name: string;
  displayOrder: number;
  createdAt?: string;
}

export interface SportsAchievement {
  id: string;
  category: string;
  playerName: string;
  competitionName: string;
  level: SportLevel;
  rank: string;
  year: string;
  course?: string;
  playerPhotoUrl?: string;
  awardPhotoUrl?: string;
  verifiedDetails: string;
  isSample: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CollegeVideo {
  id: string;
  title: string;
  eventName: string;
  videoUrl: string;
  thumbnailUrl?: string;
  description?: string;
  year: string;
  displayOrder: number;
  isSample: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type StoryQuoteFont =
  | 'auto'
  | 'editorial-serif'
  | 'handwritten-script'
  | 'modern-bold'
  | 'classic-italic'
  | 'minimal-mono';

export interface StudentMemory {
  id: string;
  fullName: string;
  batchYear: string;
  stream: string;
  motivationalMessage: string;
  quoteFontStyle?: StoryQuoteFont;
  photoUrl?: string;
  portraitTheme?: string;
  consentConfirmed: boolean;
  isSample: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface TimelineMilestone {
  id: string;
  year: string;
  title: string;
  category: TimelineCategory;
  description: string;
  sortYear: number;
  isSample: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type DrawingMediaType = 'image' | 'video';

export interface DrawingItem {
  id: string;
  title: string;
  mediaType: DrawingMediaType;
  mediaUrl: string;
  thumbnailUrl?: string;
  artistName?: string;
  medium?: string;
  description?: string;
  year: string;
  displayOrder: number;
  isSample: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AchievementPhoto {
  id: string;
  title: string;
  photoUrl: string;
  description?: string;
  year: string;
  displayOrder: number;
  isSample: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUser {
  uid: string;
  email: string;
  role: 'super_admin' | 'editor';
  displayName: string;
}

export interface PortalData {
  collegeInfo: CollegeInfo;
  faculty: FacultyMember[];
  academicResults: AcademicResult[];
  events: CollegeEvent[];
  eventCategories: EventCategory[];
  sports: SportsAchievement[];
  videos: CollegeVideo[];
  drawings: DrawingItem[];
  achievements: AchievementPhoto[];
  students: StudentMemory[];
  timeline: TimelineMilestone[];
  isCloudInitialized: boolean;
}

