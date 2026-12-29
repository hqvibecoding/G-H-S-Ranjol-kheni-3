import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Award, Calendar, Download, Maximize2, X } from 'lucide-react';
import type { AcademicResult } from '../../types/portal';
import { downloadMediaFile } from '../../utils/downloadMedia';
import { getFeaturedResultBanner } from '../../utils/portalLogic';
import { GlassModal } from '../ui/GlassModal';
import { LazyImage } from '../ui/LazyImage';

interface ResultsSectionProps {
  results: AcademicResult[];
  loading: boolean;
}

export function ResultsSection({ results, loading }: ResultsSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedBanner, setSelectedBanner] = useState<AcademicResult | null>(null);
  const [controlsRevealed, setControlsRevealed] = useState(false);

  const featuredBanner = useMemo(
    () => getFeaturedResultBanner(results),
    [results]
  );

  useEffect(() => {
    setControlsRevealed(false);
  }, [featuredBanner?.id, featuredBanner?.bannerImageUrl]);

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

  const summaryText = featuredBanner
    ? (featuredBanner.shortDescription ?? '').trim() ||
      featuredBanner.achievementsNote ||
      featuredBanner.topScoreSummary
    : '';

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
          className="max-w-2xl space-y-2.5 sm:space-y-3 mb-10 sm:mb-12"
        >
          <p className="text-[11px] sm:text-xs font-medium uppercase tracking-widest text-blue-800">
            Board Examination Highlight
          </p>
          <h2 className="font-display section-headline-single font-semibold text-slate-950">
            Academic Results
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Tap the result banner image to show Full View and Download HD options.
          </p>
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
              <div className="relative w-full bg-slate-50/70">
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
                      className="block w-full h-auto max-h-[85vh] object-contain mx-auto transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.01]"
                    />
                  </div>
                </button>

                {/* Full View & Download HD remain hidden until the user clicks/taps the image */}
                <AnimatePresence>
                  {controlsRevealed && (
                    <motion.div
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      data-testid="results-revealed-actions"
                      className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:bottom-5 z-20 flex flex-wrap sm:flex-nowrap items-center justify-center gap-2 rounded-2xl bg-slate-950/78 backdrop-blur-md border border-white/20 p-2 shadow-2xl"
                    >
                      <button
                        type="button"
                        data-testid="open-result-fullscreen-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedBanner(featuredBanner);
                        }}
                        className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white text-slate-950 text-xs sm:text-sm font-semibold hover:bg-blue-50 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Maximize2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
                        <span>Full View</span>
                      </button>

                      {featuredBanner.bannerImageUrl && (
                        <button
                          type="button"
                          data-testid="download-result-card-hd-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadMediaFile(
                              featuredBanner.bannerImageUrl!,
                              `GHS_Result_${featuredBanner.academicYear}`,
                              'image'
                            );
                          }}
                          className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-blue-700 text-white text-xs sm:text-sm font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap cursor-pointer shadow-sm"
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                          <span>Download HD</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setControlsRevealed(false);
                        }}
                        aria-label="Hide result options"
                        className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="p-5 sm:p-7 flex flex-col gap-2 bg-white border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold text-slate-900">
                    <Calendar className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                    {featuredBanner.academicYear}
                  </span>
                  {featuredBanner.isCurrent && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-blue-800">
                        <Award className="w-3.5 h-3.5" aria-hidden="true" />
                        Featured Result
                      </span>
                    </>
                  )}
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950 leading-tight">
                  Academic Results · {featuredBanner.academicYear}
                </h3>
                {summaryText && (
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
                    {summaryText}
                  </p>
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

      {/* Full-Screen Banner Zoom Modal */}
      <GlassModal
        open={Boolean(selectedBanner)}
        onClose={() => setSelectedBanner(null)}
        title={
          selectedBanner
            ? `Academic Results · ${selectedBanner.academicYear}`
            : 'Result Banner'
        }
        maxWidthClass="max-w-5xl"
      >
        {selectedBanner && (
          <div className="space-y-4">
            <div className="rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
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
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono-tabular font-semibold text-blue-800">
                    {selectedBanner.academicYear}
                  </span>
                  {selectedBanner.topScoreSummary && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedBanner.topScoreSummary}</span>
                    </>
                  )}
                </div>
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  {(selectedBanner.shortDescription ?? '').trim() ||
                    selectedBanner.achievementsNote}
                </p>
              </div>
              {selectedBanner.bannerImageUrl && (
                <button
                  type="button"
                  data-testid="download-result-hd-btn"
                  onClick={() =>
                    downloadMediaFile(
                      selectedBanner.bannerImageUrl!,
                      `GHS_Result_${selectedBanner.academicYear}`,
                      'image'
                    )
                  }
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-medium hover:bg-blue-900 transition-colors shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Download HD</span>
                </button>
              )}
            </div>
          </div>
        )}
      </GlassModal>
    </section>
  );
}
