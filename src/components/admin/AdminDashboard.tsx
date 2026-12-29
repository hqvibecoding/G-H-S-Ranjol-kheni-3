import React, { useEffect, useRef, useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  Database,
  Edit3,
  Film,
  Lock,
  LogIn,
  LogOut,
  Milestone,
  Palette,
  Plus,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  auth,
  googleProvider,
} from '../../firebase';
import {
  checkFirebaseStorageBucket,
  checkIsAdminUser,
  checkServerCloudinaryStatusDetailed,
  clearAllDemoData,
  createEventCategory,
  deleteAcademicResult,
  deleteAchievement,
  deleteCloudinaryAssets,
  deleteDrawing,
  deleteEvent,
  deleteEventCategory,
  deleteFaculty,
  deleteSport,
  deleteTimeline,
  deleteVideo,
  initializeCloudExcludingRecord,
  initializeDatabaseWithSampleData,
  saveCollegeInfo,
  upsertAcademicResult,
  upsertAchievement,
  upsertDrawing,
  upsertEvent,
  upsertFaculty,
  updateFacultyDisplayOrders,
  upsertSport,
  upsertTimeline,
  upsertVideo,
  uploadPortalImage,
  type CloudinaryCleanupResult,
  type DeletableCollection,
} from '../../services/portalService';
import type {
  CollegeEvent,
  CollegeInfo,
  FacultyMember,
  PortalData,
  SportLevel,
  SportsAchievement,
  TeachingLevel,
  TimelineCategory,
  TimelineMilestone,
} from '../../types/portal';
import {
  DEFAULT_EVENT_CATEGORIES,
  SPORT_OPTIONS,
  STAFF_ROLES,
  TEACHER_SUBJECTS,
  TIMELINE_CATEGORIES,
  computeFacultyOrderUpdates,
  countSampleRecords,
  formatOrdinalPosition,
  formatPortalErrorMessage,
  isPresetTeacherSubject,
  isTeacherRole,
  isUrlReferencedInPortal,
  normalizeStaffRole,
  slugifyId,
  sortFacultyByRoleOrder,
  sortTimelineChronological,
  validateCollegeInfoInput,
  validateEventInput,
  validateFacultyInput,
  validateSportInput,
  validateTimelineInput,
} from '../../utils/portalLogic';
import { GlassModal } from '../ui/GlassModal';
import { LazyImage } from '../ui/LazyImage';
import { AdminAchievementsTab } from './AdminAchievementsTab';
import { AdminDrawingsTab } from './AdminDrawingsTab';
import { AdminFacultyOrderList } from './AdminFacultyOrderList';
import { AdminHeroPreview } from './AdminHeroPreview';
import { AdminImageField } from './AdminImageField';
import { AdminMultiImageField } from './AdminMultiImageField';
import { AdminResultsTab } from './AdminResultsTab';
import { AdminVideosTab } from './AdminVideosTab';
import { PortraitCropModal } from './PortraitCropModal';
import { StorageSetupModal } from './StorageSetupModal';

type AdminTab =
  | 'hero'
  | 'faculty'
  | 'events'
  | 'videos'
  | 'results'
  | 'sports'
  | 'drawings'
  | 'achievements'
  | 'timeline'
  | 'settings';

interface AdminDashboardProps {
  user: User | null;
  authReady: boolean;
  adminStatus: {
    isAdmin: boolean;
    role: 'super_admin' | 'editor' | null;
    isBootstrapped: boolean;
  };
  portalData: PortalData;
  onRefreshData: (includeUnconsented?: boolean, forceFresh?: boolean) => Promise<void>;
  onExitAdmin: () => void;
}

export function AdminDashboard({
  user,
  authReady,
  adminStatus,
  portalData,
  onRefreshData,
  onExitAdmin,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('hero');
  const [cropState, setCropState] = useState<{
    src: string;
    fileName: string;
    isObjectUrl: boolean;
  } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [firebaseBucketExists, setFirebaseBucketExists] = useState<boolean | null>(null);
  const [serverCloudinaryReady, setServerCloudinaryReady] = useState<boolean | null>(null);
  const [serverCloudinaryDiagnostic, setServerCloudinaryDiagnostic] = useState<string | null>(null);
  const [showStorageSetup, setShowStorageSetup] = useState<boolean>(false);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const facultyFormRef = useRef<HTMLFormElement | null>(null);
  const eventFormRef = useRef<HTMLFormElement | null>(null);
  const sportFormRef = useRef<HTMLFormElement | null>(null);
  const timelineFormRef = useRef<HTMLFormElement | null>(null);

  // Faculty Form State
  const [editingFacultyId, setEditingFacultyId] = useState<string | null>(null);
  const [facultyForm, setFacultyForm] = useState({
    fullName: '',
    subject: '',
    department: '',
    teachingLevel: 'High School' as TeachingLevel,
    shortIntro: '',
    qualifications: '',
    degreesText: '',
    experienceYears: 5,
    achievements: '',
    achievementPhotos: [] as string[],
    verifiedDetails: '',
    photoUrl: '',
    displayOrder: 1,
  });
  const [facultyRuleAlert, setFacultyRuleAlert] = useState<string | null>(null);

  // Event Form State
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState({
    title: '',
    category: 'Annual Day',
    eventDate: '2026-03-15',
    description: '',
    coverImageUrl: '',
    galleryUrlsText: '',
  });
  const [newCategoryName, setNewCategoryName] = useState('');

  // Sports Form State
  const [editingSportId, setEditingSportId] = useState<string | null>(null);
  const [sportForm, setSportForm] = useState({
    category: 'Athletics',
    playerName: '',
    competitionName: '',
    level: 'State' as SportLevel,
    rank: '1st Place · Gold Medal',
    year: '2026',
    course: '',
    playerPhotoUrl: '',
    awardPhotoUrl: '',
    verifiedDetails: '',
  });

  // Timeline Form State
  const [editingTimelineId, setEditingTimelineId] = useState<string | null>(null);
  const [timelineForm, setTimelineForm] = useState({
    year: '2026',
    title: '',
    category: 'Milestone' as TimelineCategory,
    description: '',
    sortYear: 2026,
  });

  // College Info Form State
  const [collegeForm, setCollegeForm] = useState<CollegeInfo>(portalData.collegeInfo);
  const collegeFormRef = useRef<CollegeInfo>(portalData.collegeInfo);
  const heroSaveSeqRef = useRef<number>(0);

  useEffect(() => {
    collegeFormRef.current = collegeForm;
  }, [collegeForm]);

  useEffect(() => {
    // Only sync remote collegeInfo when no hero save is actively in flight
    if (heroSaveSeqRef.current === 0) {
      setCollegeForm(portalData.collegeInfo);
      collegeFormRef.current = portalData.collegeInfo;
    }
  }, [portalData.collegeInfo]);

  useEffect(() => {
    let active = true;
    checkServerCloudinaryStatusDetailed(true)
      .then((detail) => {
        if (!active) return;
        setServerCloudinaryReady(detail.configured);
        setServerCloudinaryDiagnostic(detail.configured ? null : (detail.reason ?? null));
        if (detail.configured) {
          setShowStorageSetup(false);
          return undefined;
        }
        return checkFirebaseStorageBucket().then((exists) => {
          if (active) setFirebaseBucketExists(exists);
        });
      })
      .catch(() => {
        /* ignore probe errors */
      });
    return () => {
      active = false;
    };
  }, [adminStatus.isAdmin]);

  const hasCloudinary = Boolean(
    collegeForm.cloudinaryCloudName?.trim() && collegeForm.cloudinaryUploadPreset?.trim()
  );

  const needsStorageSetup = (msg: string) => {
    const lower = msg.toLowerCase();
    return (
      lower.includes('not enabled yet') ||
      lower.includes('upload setup required') ||
      lower.includes('cloudinary secrets are not') ||
      lower.includes('missing in server environment') ||
      lower.includes('storage/bucket-not-found')
    );
  };

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, type === 'error' ? 6500 : 4500);
  };

  const showError = (err: unknown, fallback = 'Action failed.') => {
    const raw = err instanceof Error ? err.message : err ?? fallback;
    const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
    const adminLabel = adminStatus.isAdmin && user?.email ? user.email : undefined;
    const formatted = formatPortalErrorMessage(raw, adminLabel, hostname);
    showToast('error', formatted);
    if (needsStorageSetup(formatted)) {
      setShowStorageSetup(true);
      void checkServerCloudinaryStatusDetailed(true).then((detail) => {
        setServerCloudinaryReady(detail.configured);
        setServerCloudinaryDiagnostic(detail.configured ? null : (detail.reason ?? null));
        if (detail.configured) {
          setShowStorageSetup(false);
        }
      });
    }
  };

  const handleCopyCurrentDomain = async () => {
    if (typeof window === 'undefined') return;
    const host = window.location.hostname;
    try {
      await navigator.clipboard.writeText(host);
      showToast('success', `Copied domain: ${host}`);
    } catch {
      showToast('error', `Copy this domain manually: ${host}`);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setBusyAction('signin');
      await signInWithPopup(auth, googleProvider);
      const status = await checkIsAdminUser();
      await onRefreshData(status.isAdmin, true);
      if (status.isAdmin) {
        showToast('success', 'Signed in securely as School Admin.');
      } else {
        showToast(
          'error',
          'This Google account does not have administrator access. Please switch to the authorized school Google Admin account.'
        );
      }
    } catch (err) {
      showError(err, 'Sign-in failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    await onRefreshData(false, true);
    showToast('success', 'Signed out from administrator session.');
  };

  const closeCropModal = () => {
    setCropState((prev) => {
      if (prev?.isObjectUrl) {
        URL.revokeObjectURL(prev.src);
      }
      return null;
    });
  };

  useEffect(() => {
    return () => {
      if (cropState?.isObjectUrl) {
        URL.revokeObjectURL(cropState.src);
      }
    };
  }, [cropState]);

  const handleLockAndExit = async () => {
    try {
      await signOut(auth);
      await onRefreshData(false, true);
    } catch {
      /* ignore signout issues */
    }
    onExitAdmin();
  };

  const handleInitializeCloud = async () => {
    try {
      setBusyAction('init');
      await initializeDatabaseWithSampleData();
      await onRefreshData(true, true);
      showToast('success', 'Cloud Firestore synced! Every record can now be edited or deleted.');
    } catch (err) {
      showError(err, 'Failed to sync database.');
    } finally {
      setBusyAction(null);
    }
  };

  const discardUnsavedUrl = (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    // Never delete a live URL referenced by any saved Firestore record until Save succeeds.
    if (isUrlReferencedInPortal(trimmed, portalData)) return;
    void deleteCloudinaryAssets([trimmed]);
  };

  const formatCloudSyncToast = (
    baseMessage: string,
    cleanup?: CloudinaryCleanupResult | void,
    isReplace = false
  ): { type: 'success' | 'error'; message: string } => {
    if (!cleanup || cleanup.attempted === 0) {
      return { type: 'success', message: baseMessage };
    }
    if (cleanup.failed > 0 || cleanup.reason) {
      const detail =
        cleanup.reason || `${cleanup.failed} old cloud file(s) could not be removed from Cloudinary.`;
      return {
        type: 'error',
        message: `${baseMessage} Cloud cleanup warning: ${detail}`,
      };
    }
    if (isReplace && cleanup.deleted > 0) {
      return {
        type: 'success',
        message: `${baseMessage} Old media removed from Cloudinary.`,
      };
    }
    return { type: 'success', message: baseMessage };
  };

  const deleteWithDemoHandling = async (
    collectionName: DeletableCollection,
    id: string,
    cloudDelete: () => Promise<CloudinaryCleanupResult | void>,
    successMessage: string
  ) => {
    if (!adminStatus.isAdmin) {
      throw new Error(
        'Please sign in with the authorized school Google Admin account to delete items permanently.'
      );
    }
    let cleanup: CloudinaryCleanupResult | void = undefined;
    if (!portalData.isCloudInitialized) {
      await initializeCloudExcludingRecord(portalData, collectionName, id);
    } else {
      cleanup = await cloudDelete();
    }
    await onRefreshData(true, true);
    const toastMsg = formatCloudSyncToast(successMessage, cleanup, false);
    showToast(toastMsg.type, toastMsg.message);
  };

  const handleClearAllDemoData = () => {
    if (!adminStatus.isAdmin) {
      showToast(
        'error',
        'Please sign in with the authorized school Google Admin account first.'
      );
      return;
    }
    setConfirmState({
      title: 'Are you sure?',
      message:
        'Are you sure you want to permanently remove all sample/demo items from Database & Cloud? Your real school info stays intact.',
      onConfirm: async () => {
        setBusyAction('clearDemo');
        try {
          const removed = await clearAllDemoData(collegeForm);
          await onRefreshData(true, true);
          showToast(
            'success',
            removed > 0
              ? `Removed ${removed} demo items from Database & Cloud.`
              : 'All demo data cleared. Database is clean.'
          );
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  // Strict server/Firestore-enforced Google Admin gate (zero hardcoded client passcodes)
  if (!adminStatus.isAdmin) {
    return (
      <div className="min-h-screen pt-24 pb-16 px-4 flex items-center justify-center" data-testid="admin-auth-gate">
        <div className="glass-surface-strong rounded-3xl p-8 sm:p-10 max-w-md w-full text-center space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-800 mx-auto">
            <Shield className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-widest text-blue-800">
              Restricted School Portal
            </p>
            <h1 className="font-display text-3xl font-semibold text-slate-950">
              Administrator Sign-In
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {user
                ? `Signed in as ${user.email}, which does not have administrator permission. Please sign in with the authorized school Google Admin account.`
                : 'Sign in with your verified school Google Admin account to manage photos, teachers, events, results, videos, and history.'}
            </p>
          </div>

          {toast && (
            <div
              role="alert"
              className={`text-xs font-medium rounded-xl px-3.5 py-2.5 text-center border space-y-2 ${
                toast.type === 'error'
                  ? 'text-red-700 bg-red-50 border-red-200'
                  : 'text-emerald-800 bg-emerald-50 border-emerald-200'
              }`}
            >
              <p className="break-words">{toast.message}</p>
              {toast.type === 'error' &&
                toast.message.toLowerCase().includes('authorized domains') &&
                typeof window !== 'undefined' && (
                  <button
                    type="button"
                    onClick={handleCopyCurrentDomain}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-800 text-[11px] font-semibold hover:bg-red-100 transition-colors cursor-pointer"
                  >
                    Copy Domain
                  </button>
                )}
            </div>
          )}

          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={!authReady || busyAction === 'signin'}
              data-testid="connect-google-admin-btn"
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-blue-900 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              {!authReady
                ? 'Checking session...'
                : busyAction === 'signin'
                ? 'Connecting...'
                : user
                ? 'Switch Google Account'
                : 'Sign in with Google Admin'}
            </button>

            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Out
              </button>
            )}

            <button
              type="button"
              onClick={onExitAdmin}
              className="block w-full pt-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
            >
              Return to Public School Portal
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Event Category list for Event Form
  const availableCategories = Array.from(
    new Set([
      ...DEFAULT_EVENT_CATEGORIES,
      ...portalData.eventCategories.map((c) => c.name),
    ])
  );

  // Handlers
  const submitFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    const role = normalizeStaffRole(facultyForm.teachingLevel);
    const defaultRoleLabel =
      role === 'High School'
        ? 'High School Teacher'
        : role === 'HR'
        ? 'Head / HR'
        : role === 'Clerk'
        ? 'Office Clerk'
        : role === 'Cooking Staff'
        ? 'Cooking Staff (Mid-Day Meal)'
        : 'Support Staff (Peon)';
    const defaultQualifications = facultyForm.qualifications.trim() || defaultRoleLabel;
    const degrees = facultyForm.degreesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    const payload: FacultyMember = {
      id: editingFacultyId ?? slugifyId('fac', facultyForm.fullName),
      fullName: facultyForm.fullName.trim(),
      subject: facultyForm.subject.trim() || defaultRoleLabel,
      department:
        facultyForm.department.trim() ||
        (role === 'High School'
          ? 'High School'
          : role === 'Cooking Staff'
          ? 'Mid-Day Meal Kitchen'
          : 'School Office'),
      teachingLevel: role,
      shortIntro: facultyForm.shortIntro.trim(),
      qualifications: defaultQualifications,
      degreesAndCerts: degrees.length > 0 ? degrees : [defaultQualifications],
      experienceYears: Math.min(
        70,
        Math.max(0, Math.round(Number(facultyForm.experienceYears) || 0))
      ),
      achievements: facultyForm.achievements.trim(),
      achievementPhotos: facultyForm.achievementPhotos.slice(0, 6),
      verifiedDetails: facultyForm.verifiedDetails.trim(),
      photoUrl: facultyForm.photoUrl.trim(),
      portraitTheme: 'slate-lapis',
      displayOrder: Math.min(
        1000,
        Math.max(0, Math.round(Number(facultyForm.displayOrder) || portalData.faculty.length + 1))
      ),
      isSample: false,
    };

    const err = validateFacultyInput(payload);
    if (err) {
      showToast('error', err);
      return;
    }

    const memberId = editingFacultyId ?? slugifyId('fac', facultyForm.fullName);
    const { targetDisplayOrder, peerUpdates } = computeFacultyOrderUpdates(
      portalData.faculty,
      { id: memberId, teachingLevel: role },
      Number(facultyForm.displayOrder) || 1
    );
    const payloadWithOrder: FacultyMember = {
      ...payload,
      id: memberId,
      displayOrder: targetDisplayOrder,
    };

    try {
      setBusyAction('faculty');
      const cleanup = await upsertFaculty(payloadWithOrder, !editingFacultyId);
      if (peerUpdates.length > 0) {
        await updateFacultyDisplayOrders(peerUpdates);
      }
      await onRefreshData(true, true);
      const nextCount = portalData.faculty.length + (!editingFacultyId ? 1 : 0);
      setEditingFacultyId(null);
      setFacultyForm({
        fullName: '',
        subject: '',
        department: '',
        teachingLevel: 'High School',
        shortIntro: '',
        qualifications: '',
        degreesText: '',
        experienceYears: 5,
        achievements: '',
        achievementPhotos: [],
        verifiedDetails: '',
        photoUrl: '',
        displayOrder: nextCount + 1,
      });
      setFacultyRuleAlert(null);
      const toastMsg = formatCloudSyncToast(
        editingFacultyId
          ? `Teacher/Staff profile updated at position #${targetDisplayOrder}.`
          : `Staff profile saved at position #${targetDisplayOrder}.`,
        cleanup,
        Boolean(editingFacultyId)
      );
      showToast(toastMsg.type, toastMsg.message);
    } catch (error) {
      const raw = error instanceof Error ? error.message : String(error ?? '');
      const isPermDenied =
        raw.toLowerCase().includes('permission') || raw.toLowerCase().includes('insufficient');
      const descLen = payload.shortIntro.length;
      if (isPermDenied && adminStatus.isAdmin) {
        const photoUrl = payload.photoUrl ?? '';
        const certPhotos = payload.achievementPhotos ?? [];
        const achievementsText = payload.achievements ?? '';
        const verifiedText = payload.verifiedDetails ?? '';
        const issues: string[] = [];
        if (descLen > 400 || descLen < 10) {
          issues.push(
            `Description is ${descLen} chars (live Firestore rules still allow 10–400 until published)`
          );
        }
        if (photoUrl.length > 1024) {
          issues.push(`Photo URL is ${photoUrl.length} chars (max 1024)`);
        }
        if (certPhotos.some((u) => u.length > 1024)) {
          issues.push('A certificate photo URL exceeds 1024 chars');
        }
        if (achievementsText.length > 1000) {
          issues.push(`Achievements is ${achievementsText.length} chars (max 1000)`);
        }
        if (verifiedText.length > 800) {
          issues.push(`Verified Details is ${verifiedText.length} chars (max 800)`);
        }
        const summary =
          issues.length > 0
            ? `${issues.join(' · ')}. Update line 105 in Firebase Console Rules to: && isStr(data.shortIntro, 1, 50000)`
            : `Live Firestore rules rejected this save (desc: ${descLen} chars, role: ${payload.teachingLevel}, certs: ${certPhotos.length}, order: ${payload.displayOrder}). Publish the latest firestore.rules in Firebase Console.`;
        console.warn('Faculty Firestore rule diagnostics:', {
          descLen,
          fullNameLen: payload.fullName.length,
          subjectLen: payload.subject.length,
          departmentLen: payload.department.length,
          qualificationsLen: payload.qualifications.length,
          teachingLevel: payload.teachingLevel,
          experienceYears: payload.experienceYears,
          displayOrder: payload.displayOrder,
          photoUrlLen: photoUrl.length,
          certCount: certPhotos.length,
          maxCertUrlLen: Math.max(0, ...certPhotos.map((u) => u.length)),
          degreesCount: payload.degreesAndCerts.length,
          achievementsLen: achievementsText.length,
          verifiedDetailsLen: verifiedText.length,
        });
        setFacultyRuleAlert(summary);
        showToast('error', summary);
      } else {
        setFacultyRuleAlert(null);
        showError(error, 'Failed to save faculty.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const submitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const gallery = eventForm.galleryUrlsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (eventForm.coverImageUrl.trim() && !gallery.includes(eventForm.coverImageUrl.trim())) {
      gallery.unshift(eventForm.coverImageUrl.trim());
    }

    const payload: CollegeEvent = {
      id: editingEventId ?? slugifyId('evt', eventForm.title),
      title: eventForm.title.trim(),
      category: eventForm.category.trim(),
      eventDate: eventForm.eventDate.trim(),
      description: eventForm.description.trim(),
      coverImageUrl: eventForm.coverImageUrl.trim(),
      galleryImages: gallery.slice(0, 20),
      isSample: false,
    };

    const err = validateEventInput(payload);
    if (err) {
      showToast('error', err);
      return;
    }

    try {
      setBusyAction('event');
      const cleanup = await upsertEvent(payload, !editingEventId);
      await onRefreshData(true, true);
      setEditingEventId(null);
      setEventForm({
        title: '',
        category: 'Annual Day',
        eventDate: '2026-03-15',
        description: '',
        coverImageUrl: '',
        galleryUrlsText: '',
      });
      const toastMsg = formatCloudSyncToast(
        'School event saved securely.',
        cleanup,
        Boolean(editingEventId)
      );
      showToast(toastMsg.type, toastMsg.message);
    } catch (error) {
      showError(error, 'Failed to save event.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddCategory = async () => {
    const clean = newCategoryName.trim();
    if (clean.length < 2 || clean.length > 60) {
      showToast('error', 'Category name must be 2–60 characters.');
      return;
    }
    try {
      setBusyAction('category');
      await createEventCategory({
        id: slugifyId('cat', clean),
        name: clean,
        displayOrder: portalData.eventCategories.length + 1,
      });
      setNewCategoryName('');
      await onRefreshData(true, true);
      showToast('success', `Added category "${clean}".`);
    } catch (error) {
      showError(error, 'Failed to add category.');
    } finally {
      setBusyAction(null);
    }
  };

  const submitSport = async (e: React.FormEvent) => {
    e.preventDefault();
    const categoryClean = sportForm.category.trim();
    const playerClean = sportForm.playerName.trim();
    const yearClean = sportForm.year.trim();
    const courseClean = sportForm.course.trim();
    const rankClean = sportForm.rank.trim() || '1st Place · Gold Medal';

    const payload: SportsAchievement = {
      id: editingSportId ?? slugifyId('spt', playerClean),
      category: categoryClean,
      playerName: playerClean,
      competitionName:
        sportForm.competitionName.trim() || `${categoryClean} Championship ${yearClean}`,
      level: sportForm.level,
      rank: rankClean,
      year: yearClean,
      course: courseClean,
      playerPhotoUrl: sportForm.playerPhotoUrl.trim(),
      awardPhotoUrl: sportForm.awardPhotoUrl.trim() || sportForm.playerPhotoUrl.trim(),
      verifiedDetails:
        sportForm.verifiedDetails.trim() ||
        `${playerClean}${courseClean ? ` · ${courseClean}` : ''} · ${categoryClean} (${yearClean})`,
      isSample: false,
    };

    const err = validateSportInput(payload);
    if (err) {
      showToast('error', err);
      return;
    }

    try {
      setBusyAction('sport');
      const cleanup = await upsertSport(payload, !editingSportId);
      await onRefreshData(true, true);
      setEditingSportId(null);
      setSportForm({
        category: 'Athletics',
        playerName: '',
        competitionName: '',
        level: 'State',
        rank: '1st Place · Gold Medal',
        year: '2026',
        course: '',
        playerPhotoUrl: '',
        awardPhotoUrl: '',
        verifiedDetails: '',
      });
      const toastMsg = formatCloudSyncToast(
        'Sports achievement saved securely.',
        cleanup,
        Boolean(editingSportId)
      );
      showToast(toastMsg.type, toastMsg.message);
    } catch (error) {
      showError(error, 'Failed to save sports honor.');
    } finally {
      setBusyAction(null);
    }
  };

  const submitTimeline = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: TimelineMilestone = {
      id: editingTimelineId ?? slugifyId('tl', timelineForm.year),
      year: timelineForm.year.trim(),
      title: timelineForm.title.trim(),
      category: timelineForm.category,
      description: timelineForm.description.trim(),
      sortYear: Number(timelineForm.sortYear),
      isSample: false,
    };

    const err = validateTimelineInput(payload);
    if (err) {
      showToast('error', err);
      return;
    }

    try {
      setBusyAction('timeline');
      await upsertTimeline(payload, !editingTimelineId);
      await onRefreshData(true, true);
      setEditingTimelineId(null);
      setTimelineForm({
        year: '2026',
        title: '',
        category: 'Milestone',
        description: '',
        sortYear: 2026,
      });
      showToast('success', 'Timeline milestone saved to Firestore.');
    } catch (error) {
      showError(error, 'Failed to save timeline milestone.');
    } finally {
      setBusyAction(null);
    }
  };

  const persistHeroImages = async (urls: string[]) => {
    const cleanedUrls = urls.map((u) => u.trim()).filter(Boolean).slice(0, 10);
    const next: CollegeInfo = {
      ...collegeFormRef.current,
      heroImages: cleanedUrls,
      heroImageUrl: cleanedUrls[0] ?? '',
      establishedYear: Number(collegeFormRef.current.establishedYear) || 1971,
      isSamplePreview: false,
    };
    setCollegeForm(next);
    collegeFormRef.current = next;

    if (!adminStatus.isAdmin) {
      showToast(
        'error',
        'Please sign in with the authorized school Google Admin account to save hero changes permanently.'
      );
      return;
    }

    const err = validateCollegeInfoInput(next);
    if (err) {
      showToast('error', err);
      return;
    }

    const seq = ++heroSaveSeqRef.current;
    try {
      setBusyAction('heroSave');
      const cleanup = await saveCollegeInfo(next);
      // Only refresh remote state if this is the latest hero mutation
      if (seq === heroSaveSeqRef.current) {
        await onRefreshData(true, true);
        const toastMsg = formatCloudSyncToast(
          cleanedUrls.length === 0
            ? 'Hero photo deleted from Database.'
            : 'Hero photos updated in Database.',
          cleanup,
          cleanedUrls.length > 0
        );
        showToast(toastMsg.type, toastMsg.message);
      }
    } catch (error) {
      showError(error, 'Failed to save hero photo changes.');
    } finally {
      if (seq === heroSaveSeqRef.current) {
        heroSaveSeqRef.current = 0;
        setBusyAction(null);
      }
    }
  };

  const submitCollegeInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    const heroList = (collegeForm.heroImages ?? []).map((u) => u.trim()).filter(Boolean).slice(0, 10);
    const cleaned: CollegeInfo = {
      ...collegeForm,
      heroImages: heroList,
      heroImageUrl: heroList[0] ?? '',
      establishedYear: Number(collegeForm.establishedYear),
      isSamplePreview: false,
    };
    const err = validateCollegeInfoInput(cleaned);
    if (err) {
      showToast('error', err);
      return;
    }
    try {
      setBusyAction('settings');
      const cleanup = await saveCollegeInfo(cleaned);
      setCollegeForm(cleaned);
      collegeFormRef.current = cleaned;
      await onRefreshData(true, true);
      const toastMsg = formatCloudSyncToast(
        'Hero section & school info saved live!',
        cleanup,
        true
      );
      showToast(toastMsg.type, toastMsg.message);
    } catch (error) {
      showError(error, 'Failed to update school info.');
    } finally {
      setBusyAction(null);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ElementType }[] = [
    { id: 'hero', label: '1. Hero', icon: Database },
    { id: 'faculty', label: '2. Teachers', icon: BookOpen },
    { id: 'events', label: '3. Events', icon: Calendar },
    { id: 'videos', label: '4. Videos', icon: Film },
    { id: 'results', label: '5. Results', icon: Award },
    { id: 'sports', label: '6. Sports', icon: ShieldCheck },
    { id: 'drawings', label: '7. Drawings', icon: Palette },
    { id: 'achievements', label: '8. Achievements', icon: Trophy },
    { id: 'timeline', label: '9. History', icon: Milestone },
    { id: 'settings', label: 'School Info', icon: Settings },
  ];

  return (
    <div className="min-h-screen pt-20 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-4 right-4 sm:left-auto sm:right-6 z-50 glass-surface-strong rounded-2xl px-4 sm:px-5 py-3 flex items-center gap-3 sm:max-w-md border ${
            toast.type === 'success'
              ? 'border-blue-200 text-slate-900'
              : 'border-red-200 text-red-900'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <span className="text-xs sm:text-sm font-medium flex-1">{toast.message}</span>
          {toast.type === 'error' && needsStorageSetup(toast.message) && (
            <button
              type="button"
              onClick={() => setShowStorageSetup(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 whitespace-nowrap shrink-0"
            >
              <CloudUpload className="w-3 h-3" />
              Setup Upload
            </button>
          )}
          {toast.type === 'error' &&
            !adminStatus.isAdmin &&
            toast.message.toLowerCase().includes('connect google admin') && (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busyAction === 'signin'}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-800 text-white text-[11px] font-semibold hover:bg-blue-900 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <LogIn className="w-3 h-3" />
                {busyAction === 'signin' ? 'Connecting...' : 'Sign In'}
              </button>
            )}
        </div>
      )}

      {/* Admin Top Header Card */}
      <div className="glass-surface-strong rounded-3xl p-5 sm:p-8 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-semibold text-blue-800">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              {adminStatus.role === 'super_admin'
                ? 'Super Administrator'
                : adminStatus.role === 'editor'
                ? 'Portal Editor'
                : 'Temporary Passcode Session'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{user?.email || 'Unlocked with passcode'}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-slate-950 leading-tight">
            GOVT High School Admin Studio
          </h1>
          <p className="text-xs text-slate-500">
            Manage HR, faculty, clerk, peon &amp; cooking staff profiles, events, sports, result banner, videos, and history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {adminStatus.isAdmin && !portalData.isCloudInitialized && (
            <button
              type="button"
              onClick={handleInitializeCloud}
              disabled={busyAction === 'init'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 text-white text-xs sm:text-sm font-medium hover:bg-blue-800 transition-colors disabled:opacity-60"
            >
              <Database className="w-4 h-4" />
              {busyAction === 'init' ? 'Syncing...' : 'Sync Cloud DB'}
            </button>
          )}
          <button
            type="button"
            onClick={handleLockAndExit}
            data-testid="lock-admin-btn"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-medium hover:bg-blue-900 transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock Admin
          </button>
          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          )}
        </div>
      </div>

      {/* Live Firestore & Demo Data Status Strip */}
      {(() => {
          const sampleCount = countSampleRecords(portalData);
          const needsSync = !portalData.isCloudInitialized;
          return (
            <div
              data-testid="firestore-live-status"
              className={`mb-6 rounded-2xl border px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                needsSync
                  ? 'border-blue-200 bg-blue-50/80'
                  : 'border-emerald-200 bg-emerald-50/75'
              }`}
            >
              <div className="flex items-start gap-2.5 text-xs text-slate-800">
                <Database
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    needsSync ? 'text-blue-700' : 'text-emerald-700'
                  }`}
                  aria-hidden="true"
                />
                <p className="leading-relaxed">
                  {needsSync ? (
                    <>
                      <span className="font-semibold text-slate-950">Connected to Firestore</span> — currently showing preview demo items. Delete any single demo item below, or remove all demos at once.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-emerald-950">Firestore Live &amp; Connected</span>
                      {sampleCount > 0
                        ? ` · ${sampleCount} demo item${sampleCount === 1 ? '' : 's'} still in database.`
                        : ' · All demo items removed. Every save, upload & delete is saved permanently.'}
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {serverCloudinaryReady ? (
                  <span
                    data-testid="server-cloudinary-active"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-semibold"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    Server Cloudinary Active
                  </span>
                ) : (
                  firebaseBucketExists === false &&
                  !hasCloudinary && (
                    <button
                      type="button"
                      onClick={() => setShowStorageSetup(true)}
                      data-testid="setup-storage-btn"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors"
                    >
                      <CloudUpload className="w-3.5 h-3.5" />
                      Setup Upload Storage
                    </button>
                  )
                )}
                {needsSync && (
                  <button
                    type="button"
                    onClick={handleInitializeCloud}
                    disabled={busyAction === 'init' || busyAction === 'clearDemo'}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 transition-colors disabled:opacity-60"
                  >
                    <Database className="w-3.5 h-3.5" />
                    {busyAction === 'init' ? 'Syncing...' : 'Keep & Sync Demo Data'}
                  </button>
                )}
                {(needsSync || sampleCount > 0) && (
                  <button
                    type="button"
                    onClick={handleClearAllDemoData}
                    disabled={busyAction === 'clearDemo' || busyAction === 'init'}
                    data-testid="clear-all-demo-btn"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 transition-colors disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {busyAction === 'clearDemo' ? 'Removing...' : 'Remove All Demo Data'}
                  </button>
                )}
              </div>
            </div>
          );
        })()}

      {/* Smooth Mobile Horizontal Scrollable Tab Strip */}
      <div
        className="flex flex-nowrap items-center gap-1 p-1.5 rounded-2xl bg-slate-200/70 border border-slate-200/80 mb-6 sm:mb-8 overflow-x-auto hide-scrollbar"
        role="tablist"
        aria-label="Admin management sections"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const isSelected = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* STEP 1: HERO HEADER & PHOTOS TAB */}
      {activeTab === 'hero' && (
        <form
          onSubmit={submitCollegeInfo}
          className="space-y-6"
          data-testid="admin-hero-tab"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950">
                Step 1 · Hero Header &amp; Photos
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Edit your School Name, Hero Header Line, and campus photos below. Changes show live in the preview and on the main Hero section.
              </p>
            </div>
            <button
              type="submit"
              disabled={busyAction === 'settings' || busyAction === 'heroSave'}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-800 text-white text-sm font-semibold hover:bg-blue-900 transition-colors disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {busyAction === 'settings' || busyAction === 'heroSave' ? 'Saving...' : 'Save Hero Section'}
            </button>
          </div>

          <div className="glass-surface-strong rounded-3xl p-5 sm:p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  School Name / Main Hero Title *
                </label>
                <input
                  type="text"
                  required
                  value={collegeForm.name}
                  onChange={(e) => setCollegeForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., GOVT High School"
                  data-testid="hero-school-name-input"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Navbar Short Name *
                </label>
                <input
                  type="text"
                  required
                  value={collegeForm.shortName}
                  onChange={(e) => setCollegeForm((p) => ({ ...p, shortName: e.target.value }))}
                  placeholder="e.g., GHS Ranjol Kheni"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                Hero Header Line / Tagline *
              </label>
              <input
                type="text"
                required
                value={collegeForm.tagline}
                onChange={(e) => setCollegeForm((p) => ({ ...p, tagline: e.target.value }))}
                placeholder="e.g., Empowering Young Minds · Excellence Since 1971"
                data-testid="hero-tagline-input"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <AdminMultiImageField
              label="Upload Hero Campus Photos"
              helperText="Visitors can click the hero banner on the website to switch between these photos smoothly."
              values={
                Array.isArray(collegeForm.heroImages)
                  ? collegeForm.heroImages
                  : collegeForm.heroImageUrl
                  ? [collegeForm.heroImageUrl]
                  : []
              }
              onChange={(urls) => {
                void persistHeroImages(urls);
              }}
              onRequestRemove={(idx) => {
                const currentUrls = Array.isArray(collegeForm.heroImages)
                  ? collegeForm.heroImages
                  : collegeForm.heroImageUrl
                  ? [collegeForm.heroImageUrl]
                  : [];
                setConfirmState({
                  title: 'Are you sure?',
                  message: `Are you sure you want to delete Hero Photo #${idx + 1} from both Database & Cloud?`,
                  onConfirm: async () => {
                    await persistHeroImages(currentUrls.filter((_, i) => i !== idx));
                  },
                });
              }}
              maxImages={10}
              recommendedLabel="5–6 recommended · auto-saves"
              cloudName={collegeForm.cloudinaryCloudName}
              uploadPreset={collegeForm.cloudinaryUploadPreset}
              fallbackType="campus"
              onErrorToast={(msg) => showError(msg)}
              onSuccessToast={(msg) => showToast('success', msg)}
            />

            <AdminHeroPreview
              collegeName={collegeForm.name}
              tagline={collegeForm.tagline}
              images={
                Array.isArray(collegeForm.heroImages)
                  ? collegeForm.heroImages
                  : collegeForm.heroImageUrl
                  ? [collegeForm.heroImageUrl]
                  : []
              }
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/70">
              <button
                type="submit"
                disabled={busyAction === 'settings' || busyAction === 'heroSave'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-blue-900 transition-colors disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {busyAction === 'settings' || busyAction === 'heroSave' ? 'Saving...' : 'Save Hero Section'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('faculty')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-800 hover:text-blue-950"
              >
                Next: 2. Teachers
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      )}

      {/* STEP 2: TEACHERS & STAFF MANAGEMENT TAB */}
      {activeTab === 'faculty' && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950">
                Step 2 · High School Teachers &amp; Staff
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Strictly for GOVT High School. Select the role (HR, Teacher, Clerk, Peon, or Cooking Staff), upload photo &amp; optional certificates.
              </p>
            </div>
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold">
              High School Only
            </span>
          </div>

          <form
            ref={facultyFormRef}
            onSubmit={submitFaculty}
            className="glass-surface-strong rounded-3xl p-5 sm:p-7 space-y-6 scroll-mt-24"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="font-display text-xl font-semibold text-slate-950">
                  {editingFacultyId
                    ? `Editing Staff Profile: ${facultyForm.fullName || 'Teacher'}`
                    : 'Add Staff Member'}
                </h3>
                {editingFacultyId && (
                  <p className="text-xs font-medium text-blue-800">
                    Edit any mistake below (name, role, photo, description, or certificates) and click Update Profile.
                  </p>
                )}
              </div>
              {editingFacultyId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingFacultyId(null);
                    setFacultyForm({
                      fullName: '',
                      subject: '',
                      department: '',
                      teachingLevel: 'High School',
                      shortIntro: '',
                      qualifications: '',
                      degreesText: '',
                      experienceYears: 5,
                      achievements: '',
                      achievementPhotos: [],
                      verifiedDetails: '',
                      photoUrl: '',
                      displayOrder: portalData.faculty.length + 1,
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <AdminImageField
              label="1. Portrait Photo (Select photo to adjust & crop in circle)"
              value={facultyForm.photoUrl}
              onChange={(url) => setFacultyForm((p) => ({ ...p, photoUrl: url }))}
              cloudName={collegeForm.cloudinaryCloudName}
              uploadPreset={collegeForm.cloudinaryUploadPreset}
              fallbackType="faculty"
              previewName={facultyForm.fullName || 'Staff Member'}
              onDiscardUnsavedUrl={discardUnsavedUrl}
              onErrorToast={(msg) => showError(msg)}
              onFileSelectedForCrop={(file) => {
                const objectUrl = URL.createObjectURL(file);
                setCropState((prev) => {
                  if (prev?.isObjectUrl) URL.revokeObjectURL(prev.src);
                  return { src: objectUrl, fileName: file.name, isObjectUrl: true };
                });
              }}
              onAdjustPhoto={
                facultyForm.photoUrl
                  ? () => {
                      setCropState({
                        src: facultyForm.photoUrl,
                        fileName: `${slugifyId('staff', facultyForm.fullName || 'portrait')}.jpg`,
                        isObjectUrl: false,
                      });
                    }
                  : undefined
              }
            />

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  2. Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Mrs. Kavita Rao"
                  value={facultyForm.fullName}
                  onChange={(e) => setFacultyForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-800">
                    3. Select Role (High School) *
                  </label>
                  <span className="text-[11px] font-medium text-slate-500">
                    Display order: HR → Teacher → Clerk → Peon → Cooking Staff
                  </span>
                </div>
                <div
                  className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5"
                  role="radiogroup"
                  aria-label="Select staff role"
                  data-testid="faculty-role-select"
                >
                  {STAFF_ROLES.map((role) => {
                    const active = normalizeStaffRole(facultyForm.teachingLevel) === role;
                    const displayLabel = role === 'High School' ? 'Teacher' : role;
                    const subLabel =
                      role === 'HR'
                        ? 'Head · Shown First'
                        : role === 'High School'
                        ? 'High School'
                        : role === 'Clerk'
                        ? 'Office Clerk'
                        : role === 'Cooking Staff'
                        ? 'Badge: Cooking'
                        : 'Shown Last';
                    const testId = `role-btn-${role.toLowerCase().replace(/\s+/g, '-')}`;
                    return (
                      <button
                        key={role}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={testId}
                        onClick={() =>
                          setFacultyForm((p) => {
                            const nextRole = role as TeachingLevel;
                            const clearPresetSubject =
                              !isTeacherRole(nextRole) && isPresetTeacherSubject(p.subject);
                            return {
                              ...p,
                              teachingLevel: nextRole,
                              subject: clearPresetSubject ? '' : p.subject,
                            };
                          })
                        }
                        className={`rounded-2xl px-3.5 py-3 min-h-[56px] text-left border transition-all cursor-pointer ${
                          active
                            ? role === 'Cooking Staff'
                              ? 'bg-amber-600 text-white border-amber-700 shadow-md ring-2 ring-amber-300/60'
                              : 'bg-blue-800 text-white border-blue-900 shadow-md ring-2 ring-blue-300/60'
                            : 'bg-white text-slate-800 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                        }`}
                      >
                        <span className="block text-sm font-semibold leading-tight">
                          {displayLabel}
                        </span>
                        <span
                          className={`block text-[11px] mt-0.5 ${
                            active ? 'text-blue-100' : 'text-slate-500'
                          }`}
                        >
                          {subLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {isTeacherRole(facultyForm.teachingLevel) ? (
                <div className="space-y-2.5" data-testid="teacher-subject-section">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="faculty-subject-input"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      4. Subject (Select Teacher Subject) *
                    </label>
                    <span className="text-[11px] font-medium text-slate-500">
                      Choose from the 6 High School subjects
                    </span>
                  </div>
                  <div
                    className="grid grid-cols-2 sm:grid-cols-3 gap-2"
                    role="radiogroup"
                    aria-label="Select teacher subject"
                    data-testid="teacher-subject-presets"
                  >
                    {TEACHER_SUBJECTS.map((subj) => {
                      const active =
                        facultyForm.subject.trim().toLowerCase() === subj.toLowerCase();
                      const subjTestId = `subject-btn-${subj.toLowerCase().replace(/\s+/g, '-')}`;
                      return (
                        <button
                          key={subj}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={subjTestId}
                          onClick={() =>
                            setFacultyForm((p) => ({
                              ...p,
                              subject: subj,
                            }))
                          }
                          className={`rounded-xl px-3.5 py-2.5 min-h-[44px] text-sm font-semibold border transition-all cursor-pointer text-left flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-blue-800 text-white border-blue-900 shadow-sm ring-2 ring-blue-300/60'
                              : 'bg-white text-slate-800 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                          }`}
                        >
                          <span className="truncate">{subj}</span>
                          {active && (
                            <CheckCircle2 className="w-4 h-4 shrink-0 text-blue-100" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    id="faculty-subject-input"
                    type="text"
                    required
                    placeholder="Or type selected subject (e.g., Mathematics)"
                    value={facultyForm.subject}
                    onChange={(e) => setFacultyForm((p) => ({ ...p, subject: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="faculty-subject-input"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    4. Role Detail *
                  </label>
                  <input
                    id="faculty-subject-input"
                    type="text"
                    required
                    placeholder={
                      facultyForm.teachingLevel === 'Cooking Staff'
                        ? 'e.g., Mid-Day Meal Cook, Kitchen Assistant'
                        : facultyForm.teachingLevel === 'HR'
                        ? 'e.g., Headmaster / HR'
                        : facultyForm.teachingLevel === 'Clerk'
                        ? 'e.g., Office Clerk, Administration'
                        : 'e.g., Support Staff / Peon'
                    }
                    value={facultyForm.subject}
                    onChange={(e) => setFacultyForm((p) => ({ ...p, subject: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="faculty-experience-select"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    5. Experience (Years) *
                  </label>
                  <div className="relative">
                    <select
                      id="faculty-experience-select"
                      data-testid="faculty-experience-select"
                      value={Math.min(70, Math.max(0, Math.round(Number(facultyForm.experienceYears) || 0)))}
                      onChange={(e) =>
                        setFacultyForm((p) => ({
                          ...p,
                          experienceYears: Math.min(70, Math.max(0, Number(e.target.value) || 0)),
                        }))
                      }
                      className="w-full min-h-[44px] appearance-none px-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                    >
                      {Array.from({ length: 51 }, (_, yr) => yr).map((yr) => (
                        <option key={yr} value={yr}>
                          {yr === 0
                            ? 'Less than 1 Year (Fresher)'
                            : yr === 1
                            ? '1 Year'
                            : `${yr} Years`}
                        </option>
                      ))}
                      {Number(facultyForm.experienceYears) > 50 && (
                        <option value={Math.min(70, Math.round(Number(facultyForm.experienceYears)))}>
                          {Math.min(70, Math.round(Number(facultyForm.experienceYears)))} Years
                        </option>
                      )}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="faculty-position-select"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    6. Display Number / Position *
                  </label>
                  {(() => {
                    const otherMembers = portalData.faculty.filter(
                      (m) => m.id !== editingFacultyId
                    );
                    const maxSlot = otherMembers.length + 1;
                    const currentSlot = Math.min(
                      maxSlot,
                      Math.max(1, Math.round(Number(facultyForm.displayOrder) || maxSlot))
                    );
                    return (
                      <div className="relative">
                        <select
                          id="faculty-position-select"
                          data-testid="faculty-position-select"
                          value={currentSlot}
                          onChange={(e) =>
                            setFacultyForm((p) => ({
                              ...p,
                              displayOrder: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          className="w-full min-h-[44px] appearance-none px-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                        >
                          {Array.from({ length: maxSlot }, (_, i) => i + 1).map((pos) => (
                            <option key={pos} value={pos}>
                              {formatOrdinalPosition(pos)}
                              {pos === 1
                                ? ' — First'
                                : pos === maxSlot && maxSlot > 1
                                ? ' — End'
                                : ''}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"
                          aria-hidden="true"
                        />
                      </div>
                    );
                  })()}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  7. Description *
                </label>
                <textarea
                  rows={5}
                  required
                  placeholder="Write a clear professional description about this staff member (subjects taught, responsibilities, achievements)..."
                  value={facultyForm.shortIntro}
                  onChange={(e) => {
                    if (facultyRuleAlert) setFacultyRuleAlert(null);
                    setFacultyForm((p) => ({ ...p, shortIntro: e.target.value }));
                  }}
                  className="w-full min-h-[120px] resize-y px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {facultyRuleAlert && (
                  <div
                    role="alert"
                    className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 space-y-2"
                  >
                    <p className="font-medium leading-relaxed">{facultyRuleAlert}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText('&& isStr(data.shortIntro, 1, 50000)');
                            showToast('success', 'Copied updated rule line.');
                          } catch {
                            showToast('error', 'Copy manually: && isStr(data.shortIntro, 1, 50000)');
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                      >
                        Copy Rule Line
                      </button>
                      <a
                        href="https://console.firebase.google.com/project/fresh-vim-zv85f/firestore/databases/ghs-school-db-v2/rules"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-amber-900 text-white font-semibold hover:bg-amber-950"
                      >
                        Open Firebase Rules
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <AdminMultiImageField
              label="8. Certificates / Achievement Photos (Optional)"
              helperText="Upload 2–3 certificates or awards if available. Completely optional — you can save with 0 certificates."
              values={facultyForm.achievementPhotos}
              onChange={(urls) => setFacultyForm((p) => ({ ...p, achievementPhotos: urls }))}
              onRequestRemove={(idx) =>
                setConfirmState({
                  title: 'Are you sure?',
                  message: `Are you sure you want to remove Certificate Photo #${idx + 1}? Click Update Profile afterward to sync deletion.`,
                  onConfirm: async () => {
                    const removedUrl = facultyForm.achievementPhotos[idx];
                    setFacultyForm((p) => ({
                      ...p,
                      achievementPhotos: p.achievementPhotos.filter((_, i) => i !== idx),
                    }));
                    if (removedUrl) discardUnsavedUrl(removedUrl);
                  },
                })
              }
              maxImages={6}
              recommendedLabel="Optional · 2–3 recommended"
              cloudName={collegeForm.cloudinaryCloudName}
              uploadPreset={collegeForm.cloudinaryUploadPreset}
              fallbackType="event"
              onErrorToast={(msg) => showError(msg)}
              onSuccessToast={(msg) => showToast('success', msg)}
            />

            <details className="group rounded-2xl border border-slate-200/90 bg-white/75 overflow-hidden transition-colors open:border-blue-200 open:bg-slate-50/70">
              <summary className="cursor-pointer list-none px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 select-none hover:bg-slate-50/90 transition-colors">
                <div className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-slate-800">
                    <span>Optional Extra Details</span>
                    <span className="text-[11px] font-medium text-slate-500">
                      (Completely Optional)
                    </span>
                  </span>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Skip this section if not needed, or add qualifications, department, or notes.
                  </p>
                </div>
                <ChevronDown
                  className="w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-slate-200/70 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Qualifications
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., B.Ed., M.A."
                      value={facultyForm.qualifications}
                      onChange={(e) =>
                        setFacultyForm((p) => ({ ...p, qualifications: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Section / Department
                    </label>
                    <input
                      type="text"
                      value={facultyForm.department}
                      onChange={(e) =>
                        setFacultyForm((p) => ({ ...p, department: e.target.value }))
                      }
                      placeholder="Auto-filled as High School"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Degrees &amp; Certifications (one per line)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g., M.Sc. Physics&#10;B.Ed. Secondary Education"
                    value={facultyForm.degreesText}
                    onChange={(e) => setFacultyForm((p) => ({ ...p, degreesText: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Achievements Summary
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Awards, recognitions, or key highlights..."
                    value={facultyForm.achievements}
                    onChange={(e) =>
                      setFacultyForm((p) => ({ ...p, achievements: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Extra Verified Note
                  </label>
                  <input
                    type="text"
                    placeholder="Optional office hours or additional note"
                    value={facultyForm.verifiedDetails}
                    onChange={(e) =>
                      setFacultyForm((p) => ({ ...p, verifiedDetails: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            </details>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                disabled={busyAction === 'faculty'}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-800 text-white text-sm font-semibold hover:bg-blue-900 transition-colors disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {busyAction === 'faculty'
                  ? 'Saving...'
                  : editingFacultyId
                  ? 'Update Profile'
                  : 'Save Staff Member'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('events')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-800 hover:text-blue-950"
              >
                Next: 3. Events
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Uploaded Teachers & Staff with Position Numbers & Hold-to-Drag Reordering */}
          <AdminFacultyOrderList
            faculty={portalData.faculty}
            disabled={busyAction === 'faculty'}
            onEdit={(f) => {
              const allOrdered = sortFacultyByRoleOrder(portalData.faculty);
              const currentPos = Math.max(1, allOrdered.findIndex((m) => m.id === f.id) + 1);
              setEditingFacultyId(f.id);
              setFacultyRuleAlert(null);
              setFacultyForm({
                fullName: f.fullName,
                subject: f.subject,
                department: f.department,
                teachingLevel: normalizeStaffRole(f.teachingLevel),
                shortIntro: f.shortIntro,
                qualifications: f.qualifications,
                degreesText: f.degreesAndCerts.join('\n'),
                experienceYears: f.experienceYears,
                achievements: f.achievements ?? '',
                achievementPhotos: f.achievementPhotos ?? [],
                verifiedDetails: f.verifiedDetails ?? '',
                photoUrl: f.photoUrl ?? '',
                displayOrder: currentPos,
              });
              facultyFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            onDelete={(f) =>
              setConfirmState({
                title: 'Are you sure?',
                message: `Are you sure you want to delete ${f.fullName}? This removes their profile and uploaded photos from both Database & Cloud.`,
                onConfirm: async () => {
                  await deleteWithDemoHandling(
                    'faculty',
                    f.id,
                    () => deleteFaculty(f.id),
                    'Staff profile deleted from Database & Cloud.'
                  );
                },
              })
            }
            onCommitOrder={async (updates) => {
              try {
                await updateFacultyDisplayOrders(updates);
                await onRefreshData(true, true);
                showToast('success', 'Teacher/Staff order updated.');
              } catch (err) {
                showError(err, 'Failed to reorder staff.');
              }
            }}
          />
        </div>
      )}

      {/* PREVIOUS RESULT BANNERS TAB */}
      {activeTab === 'results' && (
        <AdminResultsTab
          results={portalData.academicResults}
          cloudName={collegeForm.cloudinaryCloudName}
          uploadPreset={collegeForm.cloudinaryUploadPreset}
          onDiscardUnsavedUrl={discardUnsavedUrl}
          onSave={async (item, isNew) => {
            const cleanup = await upsertAcademicResult(item, isNew);
            await onRefreshData(true, true);
            const toastMsg = formatCloudSyncToast(
              'Result banner saved securely.',
              cleanup,
              !isNew
            );
            showToast(toastMsg.type, toastMsg.message);
          }}
          onDelete={(id) =>
            setConfirmState({
              title: 'Are you sure?',
              message: 'Are you sure you want to delete this result banner from both Database & Cloud?',
              onConfirm: async () => {
                await deleteWithDemoHandling(
                  'academicResults',
                  id,
                  () => deleteAcademicResult(id),
                  'Result banner deleted from Database & Cloud.'
                );
              },
            })
          }
          onErrorToast={(msg) => showError(msg)}
        />
      )}

      {/* STEP 3: EVENTS MANAGEMENT TAB */}
      {activeTab === 'events' && (
        <div className="space-y-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950">
              Step 3 · School Events
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Enter the event name, description, and upload 7–8 photos below. Uploaded events appear right underneath with a Delete button.
            </p>
          </div>

          <form
            ref={eventFormRef}
            onSubmit={submitEvent}
            className="glass-surface-strong rounded-3xl p-5 sm:p-7 space-y-5 scroll-mt-24"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-slate-950">
                {editingEventId ? 'Editing Event' : 'Add New School Event'}
              </h3>
              {editingEventId && (
                <button
                  type="button"
                  onClick={() => setEditingEventId(null)}
                  className="px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Event Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Annual Day 2026"
                  value={eventForm.title}
                  onChange={(e) => setEventForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
                <select
                  value={eventForm.category}
                  onChange={(e) => setEventForm((p) => ({ ...p, category: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={eventForm.eventDate}
                  onChange={(e) => setEventForm((p) => ({ ...p, eventDate: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Short Description *
              </label>
              <textarea
                rows={2}
                required
                placeholder="Write a brief description of this school event..."
                value={eventForm.description}
                onChange={(e) => setEventForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <AdminMultiImageField
              label="Event Photos (Upload 7–8 Photos · First photo is Cover)"
              helperText="Select multiple photos at once. Each uploaded photo shows a Delete button right below."
              values={eventForm.galleryUrlsText
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean)}
              onChange={(urls) =>
                setEventForm((p) => ({
                  ...p,
                  galleryUrlsText: urls.join('\n'),
                  coverImageUrl: urls[0] || '',
                }))
              }
              onRequestRemove={(idx) => {
                const currentUrls = eventForm.galleryUrlsText
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean);
                setConfirmState({
                  title: 'Are you sure?',
                  message: `Are you sure you want to remove Event Photo #${idx + 1}? Click Save/Update Event to commit removal to Database & Cloud.`,
                  onConfirm: async () => {
                    const removedUrl = currentUrls[idx];
                    const next = currentUrls.filter((_, i) => i !== idx);
                    setEventForm((p) => ({
                      ...p,
                      galleryUrlsText: next.join('\n'),
                      coverImageUrl: next[0] || '',
                    }));
                    if (removedUrl) discardUnsavedUrl(removedUrl);
                  },
                });
              }}
              maxImages={20}
              recommendedLabel="7–8 photos recommended"
              cloudName={collegeForm.cloudinaryCloudName}
              uploadPreset={collegeForm.cloudinaryUploadPreset}
              fallbackType="event"
              onErrorToast={(msg) => showError(msg)}
              onSuccessToast={(msg) => showToast('success', msg)}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                disabled={busyAction === 'event'}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-800 text-white text-sm font-semibold hover:bg-blue-900 transition-colors"
              >
                <Save className="w-4 h-4" />
                {busyAction === 'event' ? 'Saving...' : editingEventId ? 'Update Event' : 'Save Event'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('videos')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-800 hover:text-blue-950"
              >
                Next: 4. Videos
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Uploaded Events Directly Below */}
          <div className="space-y-3">
            <h3 className="font-display text-xl font-semibold text-slate-950">
              Uploaded Events ({portalData.events.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {portalData.events.map((ev) => (
                <div
                  key={ev.id}
                  className="glass-surface rounded-2xl overflow-hidden border border-white flex flex-col"
                >
                  <div className="relative aspect-[16/10] bg-slate-100">
                    <LazyImage
                      src={ev.coverImageUrl || ev.galleryImages[0] || ''}
                      alt={ev.title}
                      fallbackType="event"
                      fallbackName={ev.title}
                      wrapperClassName="w-full h-full"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-medium">
                      {ev.category}
                    </span>
                    {ev.isSample && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-amber-100/95 text-amber-900 text-[9px] font-semibold uppercase tracking-wide">
                        Demo
                      </span>
                    )}
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-white/92 text-slate-900 font-mono-tabular text-[10px] font-semibold">
                      {ev.galleryImages.length} photos
                    </span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono-tabular text-slate-500">{ev.eventDate}</p>
                      <h4 className="font-display text-lg font-semibold text-slate-950 line-clamp-1">
                        {ev.title}
                      </h4>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEventId(ev.id);
                          setEventForm({
                            title: ev.title,
                            category: ev.category,
                            eventDate: ev.eventDate,
                            description: ev.description,
                            coverImageUrl: ev.coverImageUrl ?? '',
                            galleryUrlsText: ev.galleryImages.join('\n'),
                          });
                          eventFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:text-blue-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Are you sure?',
                            message: `Are you sure you want to delete "${ev.title}" and all its photos from Database & Cloud?`,
                            onConfirm: async () => {
                              await deleteWithDemoHandling(
                                'events',
                                ev.id,
                                () => deleteEvent(ev.id),
                                'Event deleted from Database & Cloud.'
                              );
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <details className="glass-surface rounded-2xl p-5">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800 select-none">
              Manage Custom Event Categories (Optional)
            </summary>
            <div className="pt-4 space-y-3">
              <div className="flex gap-2 max-w-md">
                <input
                  type="text"
                  placeholder="e.g. Annual Exhibition"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  disabled={busyAction === 'category'}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-blue-900"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
              {portalData.eventCategories.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {portalData.eventCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs text-slate-700"
                    >
                      <span>{cat.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Are you sure?',
                            message: `Are you sure you want to delete category "${cat.name}"?`,
                            onConfirm: async () => {
                              await deleteWithDemoHandling(
                                'eventCategories',
                                cat.id,
                                () => deleteEventCategory(cat.id),
                                'Category deleted permanently from Firestore.'
                              );
                            },
                          })
                        }
                        aria-label={`Delete ${cat.name}`}
                        className="text-red-500 hover:text-red-700 font-bold"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </details>
        </div>
      )}

      {/* STEP 6: SPORTS MANAGEMENT TAB */}
      {activeTab === 'sports' && (
        <div className="space-y-8">
          <form
            ref={sportFormRef}
            onSubmit={submitSport}
            className="glass-surface-strong rounded-3xl p-5 sm:p-7 space-y-4 scroll-mt-24"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-slate-950">
                {editingSportId ? 'Edit Sports Champion' : 'Add Sports Champion'}
              </h2>
              {editingSportId && (
                <button
                  type="button"
                  onClick={() => setEditingSportId(null)}
                  className="text-xs text-slate-500"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Select Sport *
                </label>
                <select
                  value={SPORT_OPTIONS.includes(sportForm.category) ? sportForm.category : 'Custom'}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'Custom') {
                      setSportForm((p) => ({
                        ...p,
                        category: SPORT_OPTIONS.includes(p.category) ? '' : p.category,
                      }));
                    } else {
                      setSportForm((p) => ({ ...p, category: val }));
                    }
                  }}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  {SPORT_OPTIONS.map((sport) => (
                    <option key={sport} value={sport}>
                      {sport}
                    </option>
                  ))}
                  <option value="Custom">Other Sport...</option>
                </select>
                {!SPORT_OPTIONS.includes(sportForm.category) && (
                  <input
                    type="text"
                    required
                    placeholder="Enter custom sport name"
                    value={sportForm.category}
                    onChange={(e) => setSportForm((p) => ({ ...p, category: e.target.value }))}
                    className="mt-2 w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Year *</label>
                <input
                  type="text"
                  required
                  placeholder="2026"
                  value={sportForm.year}
                  onChange={(e) => setSportForm((p) => ({ ...p, year: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-mono-tabular"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Player / Team Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Kabir Sengupta"
                value={sportForm.playerName}
                onChange={(e) => setSportForm((p) => ({ ...p, playerName: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Course / Class *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Class 10 · SSLC High School"
                value={sportForm.course}
                onChange={(e) => setSportForm((p) => ({ ...p, course: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Podium Position
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  '1st Place · Gold Medal',
                  '2nd Place · Silver Medal',
                  '3rd Place · Bronze Medal',
                  '4th Place · Finalist',
                  '5th Place · Finalist',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSportForm((p) => ({ ...p, rank: preset }))}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                      sportForm.rank === preset
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {preset.split(' · ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <AdminImageField
              label="Player / Team Photo *"
              value={sportForm.playerPhotoUrl}
              onChange={(url) =>
                setSportForm((p) => ({ ...p, playerPhotoUrl: url, awardPhotoUrl: url }))
              }
              cloudName={collegeForm.cloudinaryCloudName}
              uploadPreset={collegeForm.cloudinaryUploadPreset}
              fallbackType="sport"
              previewName={sportForm.playerName || 'Champion'}
              onDiscardUnsavedUrl={discardUnsavedUrl}
              onErrorToast={(msg) => showError(msg)}
            />

            <button
              type="submit"
              disabled={busyAction === 'sport'}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-blue-900 transition-colors"
            >
              <Save className="w-4 h-4" />
              {busyAction === 'sport' ? 'Saving...' : 'Save Sports Record'}
            </button>
          </form>

          <div className="space-y-3">
            <h3 className="font-display text-xl font-semibold text-slate-950">
              Uploaded Sports Honors ({portalData.sports.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {portalData.sports.map((sp) => (
                <div
                  key={sp.id}
                  className="glass-surface rounded-2xl p-4 flex items-center gap-4 border border-white"
                >
                  <LazyImage
                    src={sp.playerPhotoUrl || sp.awardPhotoUrl || ''}
                    alt={sp.playerName}
                    fallbackType="sport"
                    fallbackName={sp.playerName}
                    imgWidth={160}
                    wrapperClassName="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0"
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-slate-500">
                      <span className="text-blue-800 font-semibold">{sp.category}</span>
                      {sp.course ? ` · ${sp.course}` : ''} ·{' '}
                      <span className="font-mono-tabular">{sp.year}</span>
                      {sp.isSample && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-semibold uppercase tracking-wide">
                          Demo
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-lg font-semibold text-slate-950 truncate">
                      {sp.playerName}
                    </h4>
                    <p className="text-xs text-slate-600">{sp.rank}</p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSportId(sp.id);
                          setSportForm({
                            category: sp.category,
                            playerName: sp.playerName,
                            competitionName: sp.competitionName,
                            level: sp.level,
                            rank: sp.rank,
                            year: sp.year,
                            course: sp.course ?? '',
                            playerPhotoUrl: sp.playerPhotoUrl ?? '',
                            awardPhotoUrl: sp.awardPhotoUrl ?? '',
                            verifiedDetails: sp.verifiedDetails,
                          });
                          sportFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Are you sure?',
                            message: `Are you sure you want to delete the sports record for ${sp.playerName} from Database & Cloud?`,
                            onConfirm: async () => {
                              await deleteWithDemoHandling(
                                'sports',
                                sp.id,
                                () => deleteSport(sp.id),
                                'Sports achievement deleted from Database & Cloud.'
                              );
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SCHOOL EVENT VIDEOS TAB */}
      {activeTab === 'videos' && (
        <AdminVideosTab
          videos={portalData.videos}
          cloudName={collegeForm.cloudinaryCloudName}
          uploadPreset={collegeForm.cloudinaryUploadPreset}
          onDiscardUnsavedUrl={discardUnsavedUrl}
          onSave={async (item, isNew) => {
            const cleanup = await upsertVideo(item, isNew);
            await onRefreshData(true, true);
            const toastMsg = formatCloudSyncToast(
              'Event video saved securely.',
              cleanup,
              !isNew
            );
            showToast(toastMsg.type, toastMsg.message);
          }}
          onDelete={(id) =>
            setConfirmState({
              title: 'Are you sure?',
              message: 'Are you sure you want to delete this school event video from both Database & Cloud?',
              onConfirm: async () => {
                await deleteWithDemoHandling(
                  'videos',
                  id,
                  () => deleteVideo(id),
                  'Event video deleted from Database & Cloud.'
                );
              },
            })
          }
          onErrorToast={(msg) => showError(msg)}
          onSuccessToast={(msg) => showToast('success', msg)}
        />
      )}

      {/* DRAWING GALLERY TAB (PHOTOS & VIDEOS) */}
      {activeTab === 'drawings' && (
        <AdminDrawingsTab
          drawings={portalData.drawings}
          cloudName={collegeForm.cloudinaryCloudName}
          uploadPreset={collegeForm.cloudinaryUploadPreset}
          onDiscardUnsavedUrl={discardUnsavedUrl}
          onSave={async (item, isNew) => {
            const cleanup = await upsertDrawing(item, isNew);
            await onRefreshData(true, true);
            const toastMsg = formatCloudSyncToast(
              'Drawing item saved securely.',
              cleanup,
              !isNew
            );
            showToast(toastMsg.type, toastMsg.message);
          }}
          onDelete={(id) =>
            setConfirmState({
              title: 'Are you sure?',
              message: 'Are you sure you want to delete this drawing from both Database & Cloud?',
              onConfirm: async () => {
                await deleteWithDemoHandling(
                  'drawings',
                  id,
                  () => deleteDrawing(id),
                  'Drawing deleted from Database & Cloud.'
                );
              },
            })
          }
          onErrorToast={(msg) => showError(msg)}
          onSuccessToast={(msg) => showToast('success', msg)}
        />
      )}

      {/* DEDICATED ACHIEVEMENTS TAB (PHOTOS ONLY) */}
      {activeTab === 'achievements' && (
        <AdminAchievementsTab
          achievements={portalData.achievements}
          cloudName={collegeForm.cloudinaryCloudName}
          uploadPreset={collegeForm.cloudinaryUploadPreset}
          onDiscardUnsavedUrl={discardUnsavedUrl}
          onSave={async (item, isNew) => {
            const cleanup = await upsertAchievement(item, isNew);
            await onRefreshData(true, true);
            const toastMsg = formatCloudSyncToast(
              'Achievement photo saved securely.',
              cleanup,
              !isNew
            );
            showToast(toastMsg.type, toastMsg.message);
          }}
          onDelete={(id) =>
            setConfirmState({
              title: 'Are you sure?',
              message: 'Are you sure you want to delete this achievement photo from both Database & Cloud?',
              onConfirm: async () => {
                await deleteWithDemoHandling(
                  'achievements',
                  id,
                  () => deleteAchievement(id),
                  'Achievement photo deleted from Database & Cloud.'
                );
              },
            })
          }
          onErrorToast={(msg) => showError(msg)}
        />
      )}

      {/* STEP 9: HISTORY / TIMELINE MANAGEMENT TAB */}
      {activeTab === 'timeline' && (
        <div className="space-y-8">
          <form
            ref={timelineFormRef}
            onSubmit={submitTimeline}
            className="glass-surface-strong rounded-3xl p-5 sm:p-7 space-y-4 scroll-mt-24"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-slate-950">
                {editingTimelineId ? 'Edit Milestone' : 'Add Timeline Milestone'}
              </h2>
              {editingTimelineId && (
                <button
                  type="button"
                  onClick={() => setEditingTimelineId(null)}
                  className="text-xs text-slate-500"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Year Label *</label>
                <input
                  type="text"
                  required
                  value={timelineForm.year}
                  onChange={(e) => setTimelineForm((p) => ({ ...p, year: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Sort Year *</label>
                <input
                  type="number"
                  min={1800}
                  max={2100}
                  required
                  value={timelineForm.sortYear}
                  onChange={(e) =>
                    setTimelineForm((p) => ({ ...p, sortYear: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
              <select
                value={timelineForm.category}
                onChange={(e) =>
                  setTimelineForm((p) => ({
                    ...p,
                    category: e.target.value as TimelineCategory,
                  }))
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              >
                {TIMELINE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
              <input
                type="text"
                required
                value={timelineForm.title}
                onChange={(e) => setTimelineForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Verified Milestone Description *
              </label>
              <textarea
                rows={3}
                required
                value={timelineForm.description}
                onChange={(e) => setTimelineForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busyAction === 'timeline'}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-blue-900 transition-colors"
            >
              <Save className="w-4 h-4" />
              {busyAction === 'timeline' ? 'Saving...' : 'Save Milestone'}
            </button>
          </form>

          <div className="space-y-3">
            <h3 className="font-display text-xl font-semibold text-slate-950">
              Uploaded School History ({portalData.timeline.length})
            </h3>
            <div className="space-y-3">
              {sortTimelineChronological(portalData.timeline).map((tl, idx) => {
                const ord = idx === 0 ? '1st' : idx === 1 ? '2nd' : idx === 2 ? '3rd' : `${idx + 1}th`;
                return (
                <div
                  key={tl.id}
                  className="glass-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white"
                >
                  <div className="space-y-1">
                    <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-900 font-mono-tabular font-semibold border border-blue-100">
                        {ord}
                      </span>
                      <span className="font-mono-tabular font-semibold text-blue-800">{tl.year}</span>
                      <span>· {tl.category}</span>
                      {tl.isSample && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-semibold uppercase tracking-wide">
                          Demo
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-xl font-semibold text-slate-950">{tl.title}</h4>
                    <p className="text-xs text-slate-600 line-clamp-2">{tl.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTimelineId(tl.id);
                        setTimelineForm({
                          year: tl.year,
                          title: tl.title,
                          category: tl.category,
                          description: tl.description,
                          sortYear: tl.sortYear,
                        });
                        timelineFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: 'Are you sure?',
                          message: `Are you sure you want to delete milestone "${tl.title}" (${tl.year}) permanently from Firestore?`,
                          onConfirm: async () => {
                            await deleteWithDemoHandling(
                              'timeline',
                              tl.id,
                              () => deleteTimeline(tl.id),
                              'Timeline milestone deleted permanently from Firestore.'
                            );
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* COLLEGE INFO & CLOUDINARY SETTINGS TAB */}
      {activeTab === 'settings' && (
        <form
          onSubmit={submitCollegeInfo}
          className="glass-surface-strong rounded-3xl p-6 sm:p-8 max-w-4xl space-y-6"
        >
          <h2 className="font-display text-2xl font-semibold text-slate-950">
            Institutional Identity & Media Settings
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                College Full Name *
              </label>
              <input
                type="text"
                required
                value={collegeForm.name}
                onChange={(e) => setCollegeForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Navbar Short Name *
              </label>
              <input
                type="text"
                required
                value={collegeForm.shortName}
                onChange={(e) => setCollegeForm((p) => ({ ...p, shortName: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Hero Tagline *</label>
              <input
                type="text"
                required
                value={collegeForm.tagline}
                onChange={(e) => setCollegeForm((p) => ({ ...p, tagline: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Established Year *
              </label>
              <input
                type="number"
                min={1800}
                max={2100}
                required
                value={collegeForm.establishedYear}
                onChange={(e) =>
                  setCollegeForm((p) => ({ ...p, establishedYear: Number(e.target.value) }))
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">About College *</label>
            <textarea
              rows={3}
              required
              value={collegeForm.about}
              onChange={(e) => setCollegeForm((p) => ({ ...p, about: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contact Email *
              </label>
              <input
                type="email"
                required
                value={collegeForm.email}
                onChange={(e) => setCollegeForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone *</label>
              <input
                type="text"
                required
                value={collegeForm.phone}
                onChange={(e) => setCollegeForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Website URL</label>
              <input
                type="url"
                value={collegeForm.websiteUrl ?? ''}
                onChange={(e) => setCollegeForm((p) => ({ ...p, websiteUrl: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Campus Address *</label>
            <input
              type="text"
              required
              value={collegeForm.address}
              onChange={(e) => setCollegeForm((p) => ({ ...p, address: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </div>

          <div className="pt-4 border-t border-slate-200/80">
            <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/70 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-emerald-950 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  {serverCloudinaryReady
                    ? 'Secure Cloud Media Storage · Active'
                    : 'Cloud Media Storage Managed on Server'}
                </p>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  All photos &amp; videos upload through server-side security and are automatically deleted from both Database &amp; Cloud when removed.
                </p>
              </div>
              {!serverCloudinaryReady && (
                <button
                  type="button"
                  onClick={() => setShowStorageSetup(true)}
                  data-testid="settings-setup-storage-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors shrink-0"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  Check Setup
                </button>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={collegeForm.isSamplePreview}
              onChange={(e) =>
                setCollegeForm((p) => ({ ...p, isSamplePreview: e.target.checked }))
              }
            />
            Display “Sample Institutional Preview” label in Hero & Footer
          </label>

          <button
            type="submit"
            disabled={busyAction === 'settings'}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-blue-900 transition-colors"
          >
            <Save className="w-4 h-4" />
            {busyAction === 'settings' ? 'Saving...' : 'Save College Information'}
          </button>
        </form>
      )}

      {/* Circular Staff Portrait Adjust & Crop Modal */}
      <PortraitCropModal
        open={Boolean(cropState)}
        imageSrc={cropState?.src ?? null}
        fileName={cropState?.fileName}
        onClose={closeCropModal}
        onApplyBlob={async (blob, filename) => {
          const croppedFile = new File([blob], filename, { type: blob.type || 'image/webp' });
          try {
            const uploadedUrl = await uploadPortalImage(
              croppedFile,
              collegeForm.cloudinaryCloudName,
              collegeForm.cloudinaryUploadPreset,
              { maxDimension: 640 }
            );
            const previousPhotoUrl = facultyForm.photoUrl;
            setFacultyForm((p) => ({ ...p, photoUrl: uploadedUrl }));
            if (previousPhotoUrl && previousPhotoUrl !== uploadedUrl) {
              discardUnsavedUrl(previousPhotoUrl);
            }
            showToast('success', 'Cropped portrait uploaded successfully.');
          } catch (err) {
            showError(
              err,
              'Connect Google Admin to upload the cropped portrait to Firebase Storage.'
            );
            throw err;
          }
        }}
      />

      {/* Confirmation Dialog */}
      <GlassModal
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        title={confirmState?.title ?? 'Confirm Action'}
        maxWidthClass="max-w-md"
      >
        {confirmState && (
          <div className="space-y-6">
            <p className="text-sm text-slate-600 leading-relaxed">{confirmState.message}</p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  try {
                    await fn();
                  } catch (err) {
                    showError(err, 'Action failed.');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}
      </GlassModal>

      {/* Guided Storage Setup Modal (Cloudinary or Firebase Storage 404 fix) */}
      <StorageSetupModal
        open={showStorageSetup}
        onClose={() => setShowStorageSetup(false)}
        cloudName={collegeForm.cloudinaryCloudName ?? ''}
        uploadPreset={collegeForm.cloudinaryUploadPreset ?? ''}
        firebaseBucketExists={firebaseBucketExists}
        serverCloudinaryReady={serverCloudinaryReady}
        serverCloudinaryDiagnostic={serverCloudinaryDiagnostic}
        onRecheckServerCloudinary={async () => {
          const detail = await checkServerCloudinaryStatusDetailed(true);
          setServerCloudinaryReady(detail.configured);
          setServerCloudinaryDiagnostic(detail.configured ? null : (detail.reason ?? null));
          if (detail.configured) {
            showToast('success', 'Server Cloudinary secrets detected and ready!');
            setShowStorageSetup(false);
          } else {
            showToast(
              'error',
              detail.reason ??
                'Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY & CLOUDINARY_API_SECRET in Netlify → Environment variables (then Redeploy) or AI Studio Secrets.'
            );
          }
        }}
        onSaveCloudinary={async (cn, preset) => {
          const heroList = (collegeForm.heroImages ?? [])
            .map((u) => u.trim())
            .filter(Boolean)
            .slice(0, 10);
          const next: CollegeInfo = {
            ...collegeForm,
            heroImages: heroList,
            heroImageUrl: heroList[0] ?? collegeForm.heroImageUrl ?? '',
            establishedYear: Number(collegeForm.establishedYear),
            cloudinaryCloudName: cn,
            cloudinaryUploadPreset: preset,
          };
          const err = validateCollegeInfoInput(next);
          if (err) {
            throw new Error(err);
          }
          await saveCollegeInfo(next);
          setCollegeForm(next);
          await onRefreshData(adminStatus.isAdmin, true);
          showToast('success', 'Fast Cloudinary uploads enabled!');
        }}
        onRecheckFirebaseStorage={async () => {
          const exists = await checkFirebaseStorageBucket(true);
          setFirebaseBucketExists(exists);
          if (exists) {
            showToast('success', 'Firebase Storage is enabled and ready!');
            setShowStorageSetup(false);
          } else {
            showToast('error', 'Firebase Storage still returns 404 (not enabled yet).');
          }
        }}
      />
    </div>
  );
}
