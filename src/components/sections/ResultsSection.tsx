import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  X,
} from 'lucide-react';
import type { AcademicResult } from '../../types/portal';
import { downloadMediaFile } from '../../utils/downloadMedia';
import {
  getNextResultBannerIndex,
  getOrderedResultBanners,
  getPrevResultBannerIndex,
  getResultDescriptionPreview,
} from '../../utils/portalLogic';
import { GlassModal } from '../ui/GlassModal';
import { LazyImage } from '../ui/LazyImage';

interface ResultsSectionProps {
  results: AcademicResult[];
  loading: boolean;
}

export function ResultsSection({ results, loading }: ResultsSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [selectedBannerIndex, setSelectedBannerIndex] = useState<number | null>(null);
  const [controlsRevealed, setControlsRevealed] = useState(false);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [isFirstLineOverflowing, setIsFirstLineOverflowing] = useState(false);
  const summaryPreviewRef = useRef<HTMLParagraphElement | null>(null);

  const orderedBanners = useMemo(
    () => getOrderedResultBanners(results),
    [results]
  );

  useEffect(() => {
    if (orderedBanners.length === 0) {
      setActiveIndex(0);
      setSelectedBannerIndex(null);
      return;
    }
    setActiveIndex((prev) => Math.min(prev, orderedBanners.length - 1));
    setSelectedBannerIndex((prev) =>
      prev === null ? null : Math.min(prev, orderedBanners.length - 1)
    );
  }, [orderedBanners.length]);

  const featuredBanner = orderedBanners[activeIndex] ?? null;
  const selectedBanner =
    selectedBannerIndex !== null ? orderedBanners[selectedBannerIndex] ?? null : null;

  const hasMultiple = orderedBanners.length > 1;

  const summaryText = featuredBanner
    ? (featuredBanner.shortDescription ?? '').trim() ||
      featuredBanner.achievementsNote ||
      featuredBanner.topScoreSummary
    : '';

  const summaryPreview = useMemo(
    () => getResultDescriptionPreview(summaryText),
    [summaryText]
  );

  const modalSummaryText = selectedBanner
    ? (selectedBanner.shortDescription ?? '').trim() ||
      selectedBanner.achievementsNote ||
      selectedBanner.topScoreSummary ||
      ''
    : '';

  useEffect(() => {
    setControlsRevealed(false);
    setDescriptionExpanded(false);
  }, [featuredBanner?.id, featuredBanner?.bannerImageUrl, summaryText]);

  useEffect(() => {
    if (descriptionExpanded || summaryPreview.hasExtraLines) {
      setIsFirstLineOverflowing(false);
      return;
    }
    const el = summaryPreviewRef.current;
    if (!el) return;

    const measure = () => {
      setIsFirstLineOverflowing(el.scrollWidth > el.clientWidth + 1);
    };
    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [descriptionExpanded, summaryPreview.firstLine, summaryPreview.hasExtraLines]);

  const goToIndex = (nextIdx: number) => {
    if (orderedBanners.length <= 1 || nextIdx === activeIndex) return;
    setSlideDirection(nextIdx > activeIndex ? 1 : -1);
    setActiveIndex(nextIdx);
  };

  const handlePrev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!hasMultiple) return;
    setSlideDirection(-1);
    setActiveIndex((prev) => getPrevResultBannerIndex(prev, orderedBanners.length));
  };

  const handleNext = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!hasMultiple) return;
    setSlideDirection(1);
    setActiveIndex((prev) => getNextResultBannerIndex(prev, orderedBanners.length));
  };

  useEffect(() => {
    if (selectedBannerIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && hasMultiple) {
        setSelectedBannerIndex((prev) =>
          prev === null ? null : getNextResultBannerIndex(prev, orderedBanners.length)
        );
      } else if (e.key === 'ArrowLeft' && hasMultiple) {
        setSelectedBannerIndex((prev) =>
          prev === null ? null : getPrevResultBannerIndex(prev, orderedBanners.length)
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedBannerIndex, hasMultiple, orderedBanners.length]);

  useEffect(() => {
    if (!controlsRevealed || selectedBanner) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setControlsRevealed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [controlsRevealed, selectedBanner]);

  const showMoreButton = summaryPreview.hasExtraLines || isFirstLineOverflowing;

  return (
    <section
      id="results"
      className="py-14 sm:py-20 scroll-mt-16 overflow-x-clip section-perf-contain"
      data-testid="results-section"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8 sm:mb-10"
        >
          <div className="max-w-2xl space-y-2.5 sm:space-y-3">
            <p className="text-[11px] sm:text-xs font-medium uppercase tracking-widest text-blue-800">
              Board Examination Archive
            </p>
            <h2 className="font-display section-headline-single font-semibold text-slate-950">
              Academic Results
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {hasMultiple
                ? `Slide through ${orderedBanners.length} academic years, or tap the banner for Full View and Download HD options.`
                : 'Tap the result banner image to show Full View and Download HD options.'}
            </p>
          </div>

          {/* Year Slide Selector Tabs when multiple years exist */}
          {hasMultiple && (
            <div
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 max-w-full overflow-x-auto hide-scrollbar self-start md:self-auto"
              role="tablist"
              aria-label="Select result year"
              data-testid="results-year-tabs"
            >
              {orderedBanners.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-testid={`results-year-tab-${idx}`}
                    onClick={() => goToIndex(idx)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium font-mono-tabular transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isSelected
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.academicYear}
                  </button>
                );
              })}
            </div>
          )}
        </motion.div>

        {loading ? (
          <div
            className="max-w-5xl mx-auto rounded-3xl overflow-hidden border border-slate-200/70 bg-white/90 shadow-sm"
            aria-busy="true"
            aria-label="Loading academic results"
          >
            <div className="w-full h-64 sm:h-[26rem] skeleton-shimmer" />
            <div className="p-5 sm:p-7 space-y-3 border-t border-slate-100">
              <div className="h-3.5 w-28 rounded skeleton-shimmer" />
              <div className="h-7 w-64 max-w-full rounded skeleton-shimmer" />
              <div className="h-4 w-full max-w-xl rounded skeleton-shimmer" />
            </div>
          </div>
        ) : !featuredBanner ? (
          <div className="max-w-5xl mx-auto glass-surface rounded-3xl p-12 text-center text-slate-600">
            No result banner uploaded yet.
          </div>
        ) : (
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="group relative max-w-5xl mx-auto flex flex-col"
            data-testid="results-featured-banner"
          >
            <div className="relative w-full rounded-3xl overflow-hidden bg-white border border-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_32px_68px_-20px_rgba(15,23,42,0.28),0_16px_32px_-14px_rgba(30,64,175,0.14)] -translate-y-1 transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-2 hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_42px_80px_-22px_rgba(15,23,42,0.34),0_20px_40px_-14px_rgba(30,64,175,0.18)]">
              <div className="relative w-full bg-slate-50/70 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={featuredBanner.id}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, x: slideDirection * 32 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, x: slideDirection * -32 }
                    }
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <button
                      type="button"
                      data-testid="results-banner-image-btn"
                      aria-expanded={controlsRevealed}
                      onClick={() => setControlsRevealed((prev) => !prev)}
                      aria-label={
                        controlsRevealed
                          ? `Hide actions for ${featuredBanner.academicYear} result banner`
                          : `Show full view and download options for ${featuredBanner.academicYear} result banner`
                      }
                      className="relative block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 cursor-pointer"
                    >
                      <div className="relative w-full overflow-hidden bg-gradient-to-b from-slate-50 via-white to-slate-100/60">
                        <LazyImage
                          src={featuredBanner.bannerImageUrl}
                          alt={`${featuredBanner.academicYear} result banner`}
                          imgWidth={1440}
                          fallbackType="campus"
                          fallbackName={`Results ${featuredBanner.academicYear}`}
                          wrapperClassName="w-full"
                          loadingMinHeightClass="min-h-[220px] sm:min-h-[340px]"
                          className="block w-full h-auto max-h-[82vh] object-contain mx-auto transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.01]"
                        />
                      </div>
                    </button>
                  </motion.div>
                </AnimatePresence>

                {/* Subtle Round Glass Slide Controls when 2+ years are uploaded */}
                {hasMultiple && (
                  <>
                    <button
                      type="button"
                      data-testid="results-prev-btn"
                      aria-label="Previous year result"
                      title="Previous Year"
                      onClick={handlePrev}
                      className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-950/40 hover:bg-slate-950/70 text-white backdrop-blur-xl border border-white/50 shadow-[0_10px_24px_rgba(15,23,42,0.35)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      data-testid="results-next-btn"
                      aria-label="Next year result"
                      title="Next Year"
                      onClick={handleNext}
                      className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-950/40 hover:bg-slate-950/70 text-white backdrop-blur-xl border border-white/50 shadow-[0_10px_24px_rgba(15,23,42,0.35)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </>
                )}

                {/* Full View & Download HD remain hidden until the user clicks/taps the image */}
                <AnimatePresence>
                  {controlsRevealed && (
                    <motion.div
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.94 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      data-testid="results-revealed-actions"
                      className="absolute left-1/2 -translate-x-1/2 bottom-3.5 sm:bottom-5 z-20 inline-flex items-center gap-2.5"
                    >
                      <button
                        type="button"
                        data-testid="open-result-fullscreen-btn"
                        aria-label="Full view result banner"
                        title="Full View"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedBannerIndex(activeIndex);
                        }}
                        className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-slate-950/48 hover:bg-slate-950/72 text-white backdrop-blur-2xl border border-white/60 shadow-[0_10px_28px_rgba(15,23,42,0.42),inset_0_1px_0_rgba(255,255,255,0.65)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                      >
                        <Maximize2 className="w-[18px] h-[18px]" aria-hidden="true" />
                      </button>

                      {featuredBanner.bannerImageUrl && (
                        <button
                          type="button"
                          data-testid="download-result-card-hd-btn"
                          aria-label="Download HD result banner"
                          title="Download HD"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadMediaFile(
                              featuredBanner.bannerImageUrl!,
                              `GHS_Result_${featuredBanner.academicYear}`,
                              'image'
                            );
                          }}
                          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-blue-600/72 hover:bg-blue-600/92 text-white backdrop-blur-2xl border border-white/60 shadow-[0_10px_28px_rgba(29,78,216,0.45),inset_0_1px_0_rgba(255,255,255,0.65)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                        >
                          <Download className="w-[18px] h-[18px]" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setControlsRevealed(false);
                        }}
                        aria-label="Hide result options"
                        title="Close"
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-950/40 hover:bg-slate-950/65 text-white/95 backdrop-blur-2xl border border-white/45 shadow-[0_8px_20px_rgba(15,23,42,0.34),inset_0_1px_0_rgba(255,255,255,0.5)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="p-5 sm:p-7 flex flex-col gap-2 bg-white border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold text-slate-900">
                      <Calendar className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                      {featuredBanner.academicYear}
                    </span>
                    {featuredBanner.isCurrent && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-blue-800">
                          <Award className="w-3.5 h-3.5" aria-hidden="true" />
                          Latest Result
                        </span>
                      </>
                    )}
                    {hasMultiple && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-slate-500">
                          {activeIndex + 1} / {orderedBanners.length}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950 leading-tight">
                  Academic Results · {featuredBanner.academicYear}
                </h3>

                {summaryPreview.firstLine && (
                  descriptionExpanded ? (
                    <div className="max-w-3xl">
                      <p
                        data-testid="results-description-full"
                        className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line"
                      >
                        {summaryPreview.fullText}{' '}
                        <button
                          type="button"
                          data-testid="results-description-less-btn"
                          aria-expanded={true}
                          onClick={() => setDescriptionExpanded(false)}
                          className="inline text-sm font-semibold text-blue-700 hover:text-blue-900 underline-offset-2 hover:underline transition-colors cursor-pointer"
                        >
                          Less
                        </button>
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-2 max-w-3xl min-w-0">
                      <p
                        ref={summaryPreviewRef}
                        data-testid="results-description-preview"
                        className="text-sm sm:text-base text-slate-600 leading-relaxed truncate min-w-0"
                      >
                        {summaryPreview.firstLine}
                      </p>
                      {showMoreButton && (
                        <button
                          type="button"
                          data-testid="results-description-more-btn"
                          aria-expanded={false}
                          onClick={() => setDescriptionExpanded(true)}
                          className="shrink-0 text-sm font-semibold text-blue-700 hover:text-blue-900 underline-offset-2 hover:underline transition-colors cursor-pointer"
                        >
                          More
                        </button>
                      )}
                    </div>
                  )
                )}
              </div>
            </div>

            <div
              aria-hidden="true"
              className="mx-auto w-[84%] h-6 -mt-2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(15,23,42,0.24)_0%,rgba(15,23,42,0.08)_50%,transparent_76%)] pointer-events-none transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-x-95 group-hover:opacity-75"
            />
          </motion.article>
        )}
      </div>

      {/* Full-Screen Banner Zoom Modal with Previous/Next Year navigation */}
      <GlassModal
        open={Boolean(selectedBanner)}
        onClose={() => setSelectedBannerIndex(null)}
        title={
          selectedBanner
            ? `Academic Results · ${selectedBanner.academicYear}`
            : 'Result Banner'
        }
        maxWidthClass="max-w-5xl"
      >
        {selectedBanner && selectedBannerIndex !== null && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
              <LazyImage
                src={selectedBanner.bannerImageUrl}
                alt={`${selectedBanner.academicYear} result banner`}
                imgWidth={1600}
                fallbackType="campus"
                fallbackName={`Results ${selectedBanner.academicYear}`}
                wrapperClassName="w-full"
                loadingMinHeightClass="min-h-[240px] sm:min-h-[380px]"
                className="block w-full h-auto max-h-[76vh] object-contain mx-auto bg-slate-950/5"
              />
              {hasMultiple && (
                <>
                  <button
                    type="button"
                    aria-label="Previous year banner"
                    onClick={() =>
                      setSelectedBannerIndex((prev) =>
                        prev === null ? null : getPrevResultBannerIndex(prev, orderedBanners.length)
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-950/55 hover:bg-slate-950/80 text-white backdrop-blur-md border border-white/40 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next year banner"
                    onClick={() =>
                      setSelectedBannerIndex((prev) =>
                        prev === null ? null : getNextResultBannerIndex(prev, orderedBanners.length)
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-950/55 hover:bg-slate-950/80 text-white backdrop-blur-md border border-white/40 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono-tabular font-semibold text-blue-800">
                    {selectedBanner.academicYear}
                  </span>
                  {hasMultiple && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {selectedBannerIndex + 1} / {orderedBanners.length}
                      </span>
                    </>
                  )}
                  {selectedBanner.topScoreSummary && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedBanner.topScoreSummary}</span>
                    </>
                  )}
                </div>
                {modalSummaryText && (
                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                    {modalSummaryText}
                  </p>
                )}
              </div>
              {selectedBanner.bannerImageUrl && (
                <button
                  type="button"
                  data-testid="download-result-hd-btn"
                  aria-label="Download HD result banner"
                  title="Download HD"
                  onClick={() =>
                    downloadMediaFile(
                      selectedBanner.bannerImageUrl!,
                      `GHS_Result_${selectedBanner.academicYear}`,
                      'image'
                    )
                  }
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-slate-900/90 hover:bg-blue-800 text-white backdrop-blur-md border border-white/30 shadow-[0_8px_20px_rgba(15,23,42,0.18)] transition-all duration-200 hover:scale-105 active:scale-95 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
                >
                  <Download className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}
      </GlassModal>
    </section>
  );
}
