import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Pause,
  Play,
  Quote,
  Rows3,
  Sparkles,
  X,
} from 'lucide-react';
import type { StudentMemory } from '../../types/portal';
import {
  STORY_FONT_META,
  filterStudentsByBatch,
  getNextStoryIndex,
  getPrevStoryIndex,
  resolveStoryQuoteFont,
} from '../../utils/portalLogic';
import { LazyImage } from '../ui/LazyImage';
import { StudentMemoriesSkeleton } from '../ui/Skeletons';

interface StudentMemoriesSectionProps {
  students: StudentMemory[];
  loading: boolean;
}

const STORY_DURATION_MS = 5000;

export function StudentMemoriesSection({
  students,
  loading,
}: StudentMemoriesSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [showAll, setShowAll] = useState<boolean>(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [storyTick, setStoryTick] = useState<number>(0);

  const visibleStudents = useMemo(
    () => filterStudentsByBatch(students, 'All'),
    [students]
  );

  const activeStory =
    activeStoryIndex !== null ? (visibleStudents[activeStoryIndex] ?? null) : null;

  const openStory = useCallback((index: number) => {
    setIsPaused(false);
    setStoryTick((t) => t + 1);
    setActiveStoryIndex(index);
  }, []);

  const closeStory = useCallback(() => {
    setActiveStoryIndex(null);
    setIsPaused(false);
  }, []);

  const goNextStory = useCallback(() => {
    setActiveStoryIndex((prev) => {
      if (prev === null) return null;
      const next = getNextStoryIndex(prev, visibleStudents.length);
      if (next === null) {
        setIsPaused(false);
        return null;
      }
      setStoryTick((t) => t + 1);
      return next;
    });
  }, [visibleStudents.length]);

  const goPrevStory = useCallback(() => {
    setActiveStoryIndex((prev) => {
      if (prev === null) return null;
      setStoryTick((t) => t + 1);
      return getPrevStoryIndex(prev, visibleStudents.length);
    });
  }, [visibleStudents.length]);

  // Lock body scroll & handle keyboard controls while full-screen story viewer is open
  useEffect(() => {
    if (activeStoryIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeStory();
      } else if (e.key === 'ArrowRight') {
        goNextStory();
      } else if (e.key === 'ArrowLeft') {
        goPrevStory();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeStoryIndex, closeStory, goNextStory, goPrevStory]);

  // Reset story viewer if batch filter changes while closed or out of range
  useEffect(() => {
    if (activeStoryIndex !== null && activeStoryIndex >= visibleStudents.length) {
      setActiveStoryIndex(null);
    }
  }, [activeStoryIndex, visibleStudents.length]);

  const renderStoryAvatar = (student: StudentMemory, idx: number, isGrid: boolean) => (
    <button
      key={student.id}
      type="button"
      onClick={() => openStory(idx)}
      aria-label={`Open story from ${student.fullName}`}
      data-testid={`story-avatar-${idx}`}
      className={`group flex flex-col items-center text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-2xl px-1.5 pt-3 pb-2 ${
        isGrid ? 'w-full' : 'shrink-0 snap-start'
      }`}
    >
      {/* Elevated Red Instagram Story Ring with Floating Depth */}
      <div className="relative flex flex-col items-center">
        <div className="p-[3px] rounded-full bg-gradient-to-tr from-red-600 via-rose-500 to-red-500 -translate-y-2 shadow-[0_18px_28px_-6px_rgba(220,38,38,0.3),0_8px_16px_-4px_rgba(15,23,42,0.22)] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-3.5 group-hover:scale-[1.06] group-hover:shadow-[0_24px_34px_-8px_rgba(220,38,38,0.36),0_10px_18px_-4px_rgba(15,23,42,0.24)] group-active:scale-[0.95]">
          <div className="p-[2.5px] rounded-full bg-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.95)]">
            <LazyImage
              src={student.photoUrl}
              alt={student.fullName}
              eager={idx < 6}
              fallbackType="student"
              fallbackName={student.fullName}
              portraitTheme={student.portraitTheme}
              wrapperClassName="w-[74px] h-[74px] sm:w-[88px] sm:h-[88px] rounded-full overflow-hidden bg-slate-100"
              className="w-full h-full object-cover object-top"
            />
          </div>
        </div>

        {/* Soft Elliptical Contact Shadow underneath floating avatar */}
        <div
          aria-hidden="true"
          className="floating-ground-shadow w-16 h-2.5 sm:w-20 sm:h-3 rounded-full -mt-0.5 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-85 group-hover:opacity-70"
        />
      </div>

      <span className="text-xs sm:text-sm font-medium text-slate-900 mt-1.5 max-w-[92px] sm:max-w-[116px] truncate group-hover:text-red-600 transition-colors">
        {isGrid ? student.fullName : student.fullName.split(/\s+/)[0]}
      </span>
      <span className="text-[11px] text-slate-500 font-mono-tabular">
        {student.batchYear}
      </span>
    </button>
  );

  return (
    <section id="legacy" className="py-14 sm:py-20 scroll-mt-16 overflow-x-clip">
      <style>{`
        @keyframes ig-story-fill {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
      `}</style>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-5 sm:space-y-6 mb-8 sm:mb-10"
        >
          <div className="max-w-2xl space-y-2.5 sm:space-y-3">
            <p className="text-[11px] sm:text-xs font-medium uppercase tracking-widest text-blue-800">
              Graduating Cohort & Alumni Voices
            </p>
            <h2 className="font-display section-headline-single font-semibold text-slate-950">
              Our Batch & Legacy
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Tap any red-ringed portrait to watch graduating stories in full screen with automatic playback, or select See All to view every voice together.
            </p>
          </div>

          {visibleStudents.length > 0 && (
            <div className="flex items-center justify-end w-full">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                data-testid="stories-see-all-btn"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-900 bg-transparent border-0 border-b-[1.5px] border-slate-900 pb-0.5 hover:text-red-600 hover:border-red-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              >
                {showAll ? (
                  <>
                    <Rows3 className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                    <span>Single Row</span>
                  </>
                ) : (
                  <>
                    <LayoutGrid className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                    <span>See All</span>
                  </>
                )}
              </button>
            </div>
          )}
        </motion.div>

        {loading ? (
          <StudentMemoriesSkeleton />
        ) : visibleStudents.length === 0 ? (
          <div className="glass-surface rounded-3xl p-12 text-center text-slate-600">
            No consented student stories found for this selection.
          </div>
        ) : showAll ? (
          /* Expanded Structured Grid (ek ke niche pure) when See All is clicked */
          <div
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-5 gap-y-8 py-4"
            data-testid="stories-grid-view"
          >
            {visibleStudents.map((student, idx) => renderStoryAvatar(student, idx, true))}
          </div>
        ) : (
          /* Default Instagram-Style Single Horizontal Scrollable Line */
          <div
            className="flex flex-nowrap items-start gap-4 sm:gap-7 overflow-x-auto -mx-4 px-5 sm:-mx-6 sm:px-7 py-5 snap-x snap-mandatory hide-scrollbar"
            data-testid="stories-strip-view"
          >
            {visibleStudents.map((student, idx) => renderStoryAvatar(student, idx, false))}
          </div>
        )}
      </div>

      {/* Full-Screen Instagram-Style Auto-Playing Story Viewer */}
      <AnimatePresence>
        {activeStory && activeStoryIndex !== null && (
          <motion.div
            key="ig-story-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-label={`${activeStory.fullName} Story Viewer`}
            data-testid="story-fullscreen-viewer"
            className="fixed inset-0 z-[70] w-screen h-[100dvh] bg-slate-950 overflow-hidden select-none flex flex-col justify-between"
          >
            {/* Full-screen Edge-to-Edge Story Background (fills entire desktop & mobile viewport) */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeStory.id}-${storyTick}`}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0.35, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.25 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0 z-0"
              >
                {activeStory.photoUrl ? (
                  <img
                    src={activeStory.photoUrl}
                    alt={activeStory.fullName}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-[center_20%]"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-slate-900 via-blue-950 to-slate-950 flex items-center justify-center">
                    <span className="font-display text-[12rem] sm:text-[18rem] font-semibold text-white/[0.06] select-none">
                      {activeStory.fullName
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0])
                        .join('')
                        .toUpperCase()}
                    </span>
                  </div>
                )}

                {/* Balanced Cinema Vignette for Crisp Full-Width Header & Centered Quote Contrast */}
                <div
                  className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/45 to-slate-950/75"
                  aria-hidden="true"
                />
                <div
                  className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(2,6,23,0.48)_0%,rgba(2,6,23,0.22)_55%,rgba(2,6,23,0.62)_100%)]"
                  aria-hidden="true"
                />
              </motion.div>
            </AnimatePresence>

            {/* Top Segmented Progress Bars + Instagram-Style Header (full viewport width) */}
            <div className="relative z-20 w-full px-4 sm:px-8 pt-4 sm:pt-5 space-y-3.5">
              {/* Progress Bars Row */}
              <div
                className="flex items-center gap-1.5 w-full"
                aria-label={`Story ${activeStoryIndex + 1} of ${visibleStudents.length}`}
              >
                {visibleStudents.map((st, barIdx) => {
                  const isCompleted = barIdx < activeStoryIndex;
                  const isCurrent = barIdx === activeStoryIndex;
                  return (
                    <div
                      key={st.id}
                      className="h-[3px] flex-1 rounded-full bg-white/30 overflow-hidden"
                    >
                      {isCompleted && (
                        <div className="h-full w-full bg-white rounded-full" />
                      )}
                      {isCurrent && (
                        <div
                          key={`progress-${activeStory.id}-${storyTick}`}
                          onAnimationEnd={goNextStory}
                          style={{
                            transformOrigin: 'left center',
                            animationName: prefersReducedMotion ? 'none' : 'ig-story-fill',
                            animationDuration: `${STORY_DURATION_MS}ms`,
                            animationTimingFunction: 'linear',
                            animationFillMode: 'forwards',
                            animationPlayState: isPaused ? 'paused' : 'running',
                            transform: prefersReducedMotion ? 'scaleX(1)' : undefined,
                          }}
                          className="h-full w-full bg-white rounded-full will-change-transform"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Top Header: Avatar + Name + Pause & Close Icons */}
              <div className="flex items-center justify-between gap-4 w-full">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-[2px] rounded-full bg-gradient-to-tr from-red-600 via-rose-500 to-red-500 shrink-0 shadow-lg">
                    <div className="p-[1.5px] rounded-full bg-slate-950">
                      <LazyImage
                        src={activeStory.photoUrl}
                        alt={activeStory.fullName}
                        fallbackType="student"
                        fallbackName={activeStory.fullName}
                        portraitTheme={activeStory.portraitTheme}
                        wrapperClassName="w-9 h-9 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-slate-100"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  </div>

                  <div className="min-w-0 text-left">
                    <p className="text-sm sm:text-base font-semibold text-white truncate leading-tight drop-shadow-sm">
                      {activeStory.fullName}
                    </p>
                    <p className="text-[11px] sm:text-xs text-white/85 font-mono-tabular truncate">
                      Batch {activeStory.batchYear} · {activeStory.stream}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsPaused((p) => !p);
                    }}
                    aria-label={isPaused ? 'Resume story playback' : 'Pause story playback'}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    {isPaused ? (
                      <Play className="w-4 h-4 fill-white" aria-hidden="true" />
                    ) : (
                      <Pause className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeStory();
                    }}
                    aria-label="Close story viewer"
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Left / Right Invisible Tap Zones + Hold-to-Pause */}
            <div
              className="absolute inset-0 z-10 flex"
              onPointerDown={() => setIsPaused(true)}
              onPointerUp={() => setIsPaused(false)}
              onPointerLeave={() => setIsPaused(false)}
              onPointerCancel={() => setIsPaused(false)}
            >
              <button
                type="button"
                onClick={goPrevStory}
                aria-label="Previous story"
                className="w-[36%] h-full bg-transparent cursor-pointer focus-visible:outline-none"
              />
              <button
                type="button"
                onClick={goNextStory}
                aria-label="Next story"
                className="w-[64%] h-full bg-transparent cursor-pointer focus-visible:outline-none"
              />
            </div>

            {/* Vertically & Horizontally Centered Motivation Quote */}
            <div className="absolute inset-0 z-20 pointer-events-none flex flex-col items-center justify-center px-7 sm:px-16 text-center">
              <motion.div
                key={`quote-${activeStory.id}-${storyTick}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-sm sm:max-w-2xl space-y-4"
              >
                <Quote
                  className="w-7 h-7 sm:w-9 sm:h-9 text-rose-400 mx-auto drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)]"
                  aria-hidden="true"
                />
                {(() => {
                  const fontKey = resolveStoryQuoteFont(activeStory.quoteFontStyle, activeStoryIndex);
                  const fontMeta = STORY_FONT_META[fontKey];
                  return (
                    <blockquote
                      data-testid="story-quote-text"
                      data-font-style={fontKey}
                      className={`${fontMeta.fontClass} ${fontMeta.className} text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.88)]`}
                    >
                      “{activeStory.motivationalMessage}”
                    </blockquote>
                  );
                })()}
                <p className="text-[11px] sm:text-xs font-medium uppercase tracking-[0.22em] text-white/85 pt-1 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
                  — {activeStory.fullName}
                </p>
              </motion.div>
            </div>

            {/* Quiet Bottom Story Counter */}
            <div className="relative z-20 pointer-events-none pb-6 sm:pb-8 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs uppercase tracking-[0.2em] text-white/80">
              <Sparkles className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
              <span>
                Story {activeStoryIndex + 1} of {visibleStudents.length}
              </span>
            </div>

            {/* Desktop Chevron Controls inside Full-Screen Canvas */}
            {activeStoryIndex > 0 && (
              <button
                type="button"
                onClick={goPrevStory}
                aria-label="View previous student story"
                className="hidden sm:flex absolute z-30 left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}
            {activeStoryIndex < visibleStudents.length - 1 && (
              <button
                type="button"
                onClick={goNextStory}
                aria-label="View next student story"
                className="hidden sm:flex absolute z-30 right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
