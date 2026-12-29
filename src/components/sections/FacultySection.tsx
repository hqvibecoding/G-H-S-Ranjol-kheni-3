import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Download,
  GraduationCap,
} from 'lucide-react';
import type { FacultyMember } from '../../types/portal';
import { downloadMediaFile } from '../../utils/downloadMedia';
import {
  FACULTY_PAGE_SIZE,
  STAFF_ROLES,
  type StaffRoleOption,
  getFacultyAlignment,
  getPaginatedFaculty,
  getStaffRoleBadgeLabel,
  isSpecialStaffRole,
  normalizeStaffRole,
  sortFacultyByRoleOrder,
} from '../../utils/portalLogic';
import { GlassModal } from '../ui/GlassModal';
import { LazyImage } from '../ui/LazyImage';
import { FacultySkeletonList } from '../ui/Skeletons';

interface FacultySectionProps {
  faculty: FacultyMember[];
  loading: boolean;
}

interface FacultyRowProps {
  member: FacultyMember;
  index: number;
  isDesktop: boolean;
  desktopCenterOffset: number;
  mobileCenterOffset: number;
  prefersReducedMotion: boolean | null;
  onSelect: (member: FacultyMember) => void;
}

function FacultyRow({
  member,
  index,
  isDesktop,
  desktopCenterOffset,
  mobileCenterOffset,
  prefersReducedMotion,
  onSelect,
}: FacultyRowProps) {
  const rowRef = useRef<HTMLElement | null>(null);
  const isInView = useInView(rowRef, { once: true, amount: 0.12 });

  const alignment = getFacultyAlignment(index);
  const isRight = alignment === 'right';
  const offset = isDesktop ? desktopCenterOffset : mobileCenterOffset;
  const startOffsetX = isRight ? -offset : offset;
  const textRevealDelay = isDesktop ? 0.18 : 0.12;

  return (
    <article
      ref={rowRef}
      data-testid={`faculty-card-${index}`}
      data-alignment={alignment}
      className="py-5 sm:py-8 border-b border-slate-200/55 last:border-b-0 section-perf-contain"
    >
      {/* 2-Row Grid ensures Portrait and Details sit on the exact same horizontal line on phone & desktop */}
      <div
        className={`grid gap-x-4 sm:gap-x-10 lg:gap-x-16 gap-y-2 items-center ${
          isRight
            ? 'grid-cols-[minmax(0,1fr)_104px] sm:grid-cols-[minmax(0,1fr)_12rem] md:grid-cols-[minmax(0,1fr)_16rem]'
            : 'grid-cols-[104px_minmax(0,1fr)] sm:grid-cols-[12rem_minmax(0,1fr)] md:grid-cols-[16rem_minmax(0,1fr)]'
        }`}
      >
        {/* Row 1, Portrait Column: Smooth center-to-side glide aligned level with text details */}
        <div
          className={`row-start-1 flex flex-col items-center justify-center ${
            isRight ? 'col-start-2' : 'col-start-1'
          }`}
        >
          <motion.div
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, x: startOffsetX }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1, x: 0 }
                : isInView
                  ? { opacity: 1, x: 0 }
                  : { opacity: 0, x: startOffsetX }
            }
            transition={{
              duration: isInView ? (isDesktop ? 0.62 : 0.48) : 0.2,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative flex flex-col items-center group"
          >
            <div className="relative p-1 sm:p-2 rounded-full bg-white/95 border border-white shadow-[inset_0_1px_0_rgba(255,255,255,1),0_16px_30px_-10px_rgba(15,23,42,0.2),0_4px_12px_-3px_rgba(15,23,42,0.09)] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1 group-hover:scale-[1.03]">
              <LazyImage
                src={member.photoUrl}
                alt={member.fullName}
                eager={index < 4}
                imgWidth={360}
                sizes="(max-width: 640px) 104px, (max-width: 768px) 160px, 210px"
                fallbackType="faculty"
                fallbackName={member.fullName}
                portraitTheme={member.portraitTheme}
                wrapperClassName="w-[88px] h-[88px] sm:w-40 sm:h-40 md:w-52 md:h-52 rounded-full overflow-hidden bg-slate-100 ring-1 ring-slate-200/60"
                className="w-full h-full object-cover object-top"
              />

              {/* Repeating Floating Pop-Up Badge on HR, Clerk, Peon & Cooking Staff Photos */}
              {isSpecialStaffRole(member.teachingLevel) && (
                <motion.span
                  data-testid={`staff-role-badge-${member.teachingLevel.toLowerCase().replace(/\s+/g, '-')}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85, y: 6 }}
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1, scale: 1, y: 0 }
                      : {
                          opacity: 1,
                          scale: 1,
                          y: [0, -6, 0],
                        }
                  }
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.2 }
                      : {
                          opacity: { duration: 0.35 },
                          scale: { duration: 0.35, ease: [0.16, 1, 0.3, 1] },
                          y: {
                            repeat: Infinity,
                            duration: 2.6,
                            ease: 'easeInOut',
                          },
                        }
                  }
                  className={`pointer-events-none absolute -bottom-1.5 sm:-bottom-2 left-1/2 -translate-x-1/2 z-20 px-2.5 sm:px-3.5 py-0.5 sm:py-1 rounded-full border text-[10px] sm:text-xs font-bold uppercase tracking-[0.12em] shadow-[0_8px_18px_-6px_rgba(15,23,42,0.3)] whitespace-nowrap ${
                    member.teachingLevel === 'HR'
                      ? 'bg-blue-700 border-blue-200/90 text-white'
                      : member.teachingLevel === 'Clerk'
                      ? 'bg-indigo-700 border-indigo-200/90 text-white'
                      : member.teachingLevel === 'Cooking Staff'
                      ? 'bg-amber-600 border-amber-200/90 text-white'
                      : 'bg-emerald-700 border-emerald-200/90 text-white'
                  }`}
                >
                  {getStaffRoleBadgeLabel(member.teachingLevel)}
                </motion.span>
              )}
            </div>

            {/* Soft Elliptical Grounded Contact Shadow positioned outside flow for exact midline alignment with details */}
            <div
              aria-hidden="true"
              className="floating-ground-shadow pointer-events-none absolute left-1/2 -translate-x-1/2 -bottom-2.5 sm:-bottom-3.5 w-16 h-2 sm:w-28 sm:h-3.5 rounded-full transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-90 group-hover:opacity-75"
            />
          </motion.div>
        </div>

        {/* Row 1, Details Column: Shares the exact vertical midline with the portrait */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={
            prefersReducedMotion
              ? { opacity: 1, y: 0 }
              : isInView
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 12 }
          }
          transition={{
            duration: isInView ? 0.56 : 0.24,
            delay: isInView && !prefersReducedMotion ? textRevealDelay : 0,
            ease: [0.16, 1, 0.3, 1],
          }}
          className={`row-start-1 self-center min-w-0 space-y-1.5 sm:space-y-3.5 ${
            isRight ? 'col-start-1 text-right' : 'col-start-2 text-left'
          }`}
        >
          <div
            className={`flex flex-nowrap items-center gap-x-1.5 text-[11px] sm:text-xs text-slate-500 overflow-hidden min-w-0 ${
              isRight ? 'justify-end' : 'justify-start'
            }`}
          >
            <span className="font-medium text-slate-800 truncate min-w-0">
              {member.subject}
            </span>
            <span aria-hidden="true" className="hidden sm:inline shrink-0">·</span>
            <span className="hidden sm:inline truncate">{member.department}</span>
            <span aria-hidden="true" className="shrink-0">·</span>
            <span className="font-mono-tabular whitespace-nowrap shrink-0">
              {member.experienceYears === 0
                ? 'Fresher'
                : member.experienceYears === 1
                ? '1 yr'
                : `${member.experienceYears} yrs`}
            </span>
          </div>

          <p className="text-xs sm:text-base md:text-lg text-slate-700 leading-relaxed max-w-2xl line-clamp-3 sm:line-clamp-5 break-words whitespace-pre-line">
            {member.shortIntro}
          </p>

          <div className="hidden sm:block text-xs text-slate-500 pt-0.5">
            <span className="font-medium text-slate-700">Qualifications:</span>{' '}
            {member.qualifications}
          </div>

          <div
            className={`pt-0.5 sm:pt-1.5 flex ${
              isRight ? 'justify-end' : 'justify-start'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelect(member)}
              className="inline-block text-xs sm:text-sm font-medium text-slate-900 bg-transparent border-b-[1.5px] border-slate-900 pb-0.5 hover:text-blue-800 hover:border-blue-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              More Details
            </button>
          </div>
        </motion.div>

        {/* Row 2, Name & Level: Anchored neatly beneath the portrait without affecting Row 1 alignment */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={
            prefersReducedMotion
              ? { opacity: 1, y: 0 }
              : isInView
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 10 }
          }
          transition={{
            duration: isInView ? 0.5 : 0.22,
            delay: isInView && !prefersReducedMotion ? textRevealDelay : 0,
            ease: [0.16, 1, 0.3, 1],
          }}
          className={`row-start-2 text-center self-start pt-2.5 sm:pt-4 ${
            isRight ? 'col-start-2' : 'col-start-1'
          }`}
        >
          <h3 className="font-display text-[15px] sm:text-xl md:text-2xl font-semibold text-slate-950 leading-tight">
            {member.fullName}
          </h3>
          <p className="text-[11px] sm:text-xs font-medium text-blue-800 mt-0.5">
            {normalizeStaffRole(member.teachingLevel)}
          </p>
        </motion.div>
      </div>
    </article>
  );
}

export function FacultySection({ faculty, loading }: FacultySectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedLevel, setSelectedLevel] = useState<'All' | StaffRoleOption>('All');
  const [visibleCount, setVisibleCount] = useState<number>(FACULTY_PAGE_SIZE);
  const [activeFaculty, setActiveFaculty] = useState<FacultyMember | null>(null);
  const [previewCertUrl, setPreviewCertUrl] = useState<string | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    const updateWidth = () => setViewportWidth(window.innerWidth);
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const isDesktop = viewportWidth >= 768;
  const containerInnerWidth = Math.min(1152, viewportWidth) - (isDesktop ? 64 : 32);
  const desktopCenterOffset = Math.max(160, Math.round(containerInnerWidth / 2 - 128));
  const mobileCenterOffset = Math.max(48, Math.round(containerInnerWidth / 2 - 58));

  const sortedFaculty = useMemo(() => sortFacultyByRoleOrder(faculty), [faculty]);

  const filteredFaculty = useMemo(() => {
    if (selectedLevel === 'All') return sortedFaculty;
    return sortedFaculty.filter((f) => normalizeStaffRole(f.teachingLevel) === selectedLevel);
  }, [sortedFaculty, selectedLevel]);

  const { visible, hasMore } = useMemo(
    () => getPaginatedFaculty(filteredFaculty, visibleCount),
    [filteredFaculty, visibleCount]
  );

  const handleLevelChange = (level: 'All' | StaffRoleOption) => {
    setSelectedLevel(level);
    setVisibleCount(FACULTY_PAGE_SIZE);
  };

  const handleShowAll = () => {
    setVisibleCount(filteredFaculty.length);
  };

  return (
    <section id="faculty" className="py-14 sm:py-20 scroll-mt-16 overflow-x-clip">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading & Teaching Level Filter */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-5 sm:space-y-6 mb-10 sm:mb-14"
        >
          <div className="max-w-2xl space-y-2.5 sm:space-y-3">
            <p className="text-[11px] sm:text-xs font-medium uppercase tracking-widest text-blue-800">
              HR, Educators, Office, Support &amp; Cooking Staff
            </p>
            <h2 className="font-display section-headline-single font-semibold text-slate-950">
              Faculty &amp; Staff
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Meet the dedicated HR leadership, High School educators, office clerk, campus support, and cooking staff guiding GOVT High School every day.
            </p>
          </div>

          <div
            className="flex flex-nowrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 border border-slate-200/80 max-w-full w-fit overflow-x-auto hide-scrollbar scroll-smooth snap-x snap-proximity touch-pan-x"
            role="tablist"
            aria-label="Filter staff by role"
            data-testid="staff-role-filter"
          >
            {(['All', ...STAFF_ROLES] as const).map((level) => {
              const isSelected = selectedLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={(e) => {
                    handleLevelChange(level);
                    e.currentTarget.scrollIntoView({
                      behavior: 'smooth',
                      inline: 'center',
                      block: 'nearest',
                    });
                  }}
                  className={`px-3.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isSelected
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </motion.div>

        {loading ? (
          <FacultySkeletonList />
        ) : visible.length === 0 ? (
          <div className="py-12 text-center text-slate-600">
            No staff profiles found in this category yet.
          </div>
        ) : (
          <div className="space-y-10 sm:space-y-20" data-testid="faculty-list">
            {visible.map((member, index) => (
              <FacultyRow
                key={member.id}
                member={member}
                index={index}
                isDesktop={isDesktop}
                desktopCenterOffset={desktopCenterOffset}
                mobileCenterOffset={mobileCenterOffset}
                prefersReducedMotion={prefersReducedMotion}
                onSelect={setActiveFaculty}
              />
            ))}
          </div>
        )}

        {/* Minimal Plain-Text "See All" Button with Arrow (no background) */}
        {!loading && hasMore && (
          <div className="mt-10 sm:mt-12 flex justify-center">
            <button
              type="button"
              onClick={handleShowAll}
              data-testid="faculty-see-all-btn"
              className="group inline-flex items-center gap-2 bg-transparent border-0 border-b-[1.5px] border-slate-900 pb-1 text-sm sm:text-base font-semibold tracking-wide text-slate-950 hover:text-blue-800 hover:border-blue-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <span>See All</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1"
                aria-hidden="true"
              />
            </button>
          </div>
        )}
      </div>

      {/* Faculty More Details Glassmorphism Modal */}
      <GlassModal
        open={Boolean(activeFaculty)}
        onClose={() => {
          setPreviewCertUrl(null);
          setActiveFaculty(null);
        }}
        title={activeFaculty?.fullName ?? 'Faculty Details'}
        maxWidthClass="max-w-2xl"
      >
        {activeFaculty && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 pb-6 border-b border-slate-200/80">
              <div className="flex flex-col items-center gap-2 shrink-0">
                <div className="p-1.5 rounded-full bg-gradient-to-br from-white via-blue-50 to-slate-200 border border-slate-200">
                  <LazyImage
                    src={activeFaculty.photoUrl}
                    alt={activeFaculty.fullName}
                    fallbackType="faculty"
                    fallbackName={activeFaculty.fullName}
                    portraitTheme={activeFaculty.portraitTheme}
                    wrapperClassName="w-32 h-32 sm:w-36 sm:h-36 rounded-full overflow-hidden bg-slate-100"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                {activeFaculty.photoUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadMediaFile(activeFaculty.photoUrl!, activeFaculty.fullName, 'image')
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-800 hover:text-blue-950 cursor-pointer"
                  >
                    <Download className="w-3 h-3" aria-hidden="true" />
                    Download Photo
                  </button>
                )}
              </div>

              <div className="space-y-2 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-slate-500">
                  <span className="font-medium text-blue-800">
                    {normalizeStaffRole(activeFaculty.teachingLevel)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeFaculty.department}</span>
                </div>
                <h3 className="font-display text-3xl font-semibold text-slate-950">
                  {activeFaculty.fullName}
                </h3>
                <p className="text-sm font-medium text-slate-700">
                  {activeFaculty.subject}
                </p>
                <p className="text-sm text-slate-600 leading-relaxed pt-1 whitespace-pre-line break-words">
                  {activeFaculty.shortIntro}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-slate-50/90 border border-slate-200/70 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
                  <GraduationCap className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  Educational Qualifications
                </div>
                <p className="text-sm font-medium text-slate-900">
                  {activeFaculty.qualifications}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50/90 border border-slate-200/70 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
                  <Briefcase className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  Teaching Experience
                </div>
                <p className="text-sm font-medium text-slate-900 font-mono-tabular">
                  {activeFaculty.experienceYears === 0
                    ? 'Less than 1 Year of Academic Service'
                    : activeFaculty.experienceYears === 1
                    ? '1 Year of Academic Service'
                    : `${activeFaculty.experienceYears} Years of Academic Service`}
                </p>
              </div>
            </div>

            {activeFaculty.degreesAndCerts.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-xs font-medium uppercase tracking-wider text-slate-500 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  Degrees & Certifications
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {activeFaculty.degreesAndCerts.map((cert, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-blue-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{cert}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeFaculty.achievements && (
              <div className="space-y-2">
                <h4 className="text-xs font-medium uppercase tracking-wider text-slate-500 flex items-center gap-2">
                  <Award className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  Professional Achievements
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeFaculty.achievements}
                </p>
              </div>
            )}

            {activeFaculty.achievementPhotos && activeFaculty.achievementPhotos.length > 0 && (
              <div className="space-y-3" data-testid="faculty-certificates-grid">
                <h4 className="text-xs font-medium uppercase tracking-wider text-slate-500 flex items-center gap-2">
                  <Award className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  Certificates & Achievement Gallery
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {activeFaculty.achievementPhotos.map((photoUrl, idx) => (
                    <button
                      key={`${activeFaculty.id}-cert-${idx}`}
                      type="button"
                      onClick={() => setPreviewCertUrl(photoUrl)}
                      aria-label={`View certificate photo ${idx + 1} for ${activeFaculty.fullName}`}
                      className="group aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200 hover:border-blue-300 transition-all shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <LazyImage
                        src={photoUrl}
                        alt={`${activeFaculty.fullName} achievement ${idx + 1}`}
                        fallbackType="event"
                        fallbackName={activeFaculty.fullName}
                        wrapperClassName="w-full h-full"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeFaculty.verifiedDetails && (
              <div className="pt-4 border-t border-slate-200/80 text-xs text-slate-500">
                {activeFaculty.verifiedDetails}
              </div>
            )}
          </div>
        )}
      </GlassModal>

      {/* Enlarged Certificate Viewer */}
      <GlassModal
        open={Boolean(previewCertUrl)}
        onClose={() => setPreviewCertUrl(null)}
        title="Achievement / Certificate"
        maxWidthClass="max-w-3xl"
      >
        {previewCertUrl && (
          <div className="space-y-3">
            <div className="rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
              <img
                src={previewCertUrl}
                alt="Faculty achievement certificate"
                referrerPolicy="no-referrer"
                className="w-full max-h-[70vh] object-contain mx-auto"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                data-testid="download-cert-hd-btn"
                onClick={() =>
                  downloadMediaFile(
                    previewCertUrl,
                    `${activeFaculty?.fullName ?? 'staff'}_certificate`,
                    'image'
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-blue-900 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download HD</span>
              </button>
            </div>
          </div>
        )}
      </GlassModal>
    </section>
  );
}
