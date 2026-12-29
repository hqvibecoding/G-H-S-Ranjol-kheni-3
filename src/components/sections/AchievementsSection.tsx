import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Download, Maximize2 } from 'lucide-react';
import type { AchievementPhoto } from '../../types/portal';
import { downloadMediaFile } from '../../utils/downloadMedia';
import {
  getNextLightboxIndex,
  getPrevLightboxIndex,
  sortAchievements,
} from '../../utils/portalLogic';
import { GlassModal } from '../ui/GlassModal';
import { LazyImage } from '../ui/LazyImage';

interface AchievementsSectionProps {
  achievements: AchievementPhoto[];
  loading: boolean;
}

export function AchievementsSection({
  achievements,
  loading,
}: AchievementsSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const orderedAchievements = useMemo(
    () => sortAchievements(achievements),
    [achievements]
  );

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && orderedAchievements.length > 1) {
        setActiveIndex((prev) =>
          prev === null ? null : getNextLightboxIndex(prev, orderedAchievements.length)
        );
      } else if (e.key === 'ArrowLeft' && orderedAchievements.length > 1) {
        setActiveIndex((prev) =>
          prev === null ? null : getPrevLightboxIndex(prev, orderedAchievements.length)
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, orderedAchievements.length]);

  const activeItem =
    activeIndex !== null ? orderedAchievements[activeIndex] ?? null : null;

  return (
    <section
      id="achievements"
      className="py-14 sm:py-20 scroll-mt-16 overflow-x-clip section-perf-contain"
      data-testid="achievements-section"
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
            School Honors &amp; Recognition
          </p>
          <h2 className="font-display section-headline-single font-semibold text-slate-950">
            Achievements
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            A dedicated photographic gallery celebrating our school awards, certificates, trophies, and proud moments.
          </p>
        </motion.div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-3xl overflow-hidden border border-slate-200/70 bg-white/90 shadow-sm"
              >
                <div className="aspect-[4/3] w-full skeleton-shimmer" />
                <div className="p-5 space-y-2.5">
                  <div className="h-3.5 w-20 rounded skeleton-shimmer" />
                  <div className="h-6 w-3/4 rounded skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : orderedAchievements.length === 0 ? (
          <div className="glass-surface rounded-3xl p-12 text-center text-slate-600">
            No achievement photos uploaded yet.
          </div>
        ) : (
          <div
            className={`grid gap-6 sm:gap-8 ${
              orderedAchievements.length === 1
                ? 'grid-cols-1 max-w-2xl mx-auto'
                : orderedAchievements.length === 2
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
            data-testid="achievements-grid"
          >
            {orderedAchievements.map((item, idx) => (
              <motion.article
                key={item.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 'some' }}
                transition={{
                  duration: 0.45,
                  delay: (idx % 3) * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="group flex flex-col"
              >
                <button
                  type="button"
                  data-testid={`achievement-card-${idx}`}
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View achievement photo: ${item.title}`}
                  className="w-full h-full flex flex-col text-left rounded-3xl overflow-hidden glass-surface-strong border border-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_18px_36px_-14px_rgba(15,23,42,0.16),0_6px_14px_-6px_rgba(15,23,42,0.07)] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:shadow-[0_26px_46px_-14px_rgba(15,23,42,0.22)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    <LazyImage
                      src={item.photoUrl}
                      alt={item.title}
                      imgWidth={720}
                      fallbackType="sport"
                      fallbackName={item.title}
                      wrapperClassName="w-full h-full"
                      className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute right-3 bottom-3 inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-950/50 text-white backdrop-blur-md border border-white/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-2">
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono-tabular font-semibold text-blue-800">
                        {item.year}
                      </p>
                      <h3 className="font-display text-xl font-semibold text-slate-950 leading-snug group-hover:text-blue-900 transition-colors">
                        {item.title}
                      </h3>
                    </div>
                    {item.description && (
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">
                        {item.description}
                      </p>
                    )}
                  </div>
                </button>

                <div
                  aria-hidden="true"
                  className="floating-ground-shadow mx-auto w-3/4 h-3 -mt-1 rounded-full pointer-events-none"
                />
              </motion.article>
            ))}
          </div>
        )}
      </div>

      {/* Achievement Photo Lightbox Popup */}
      <GlassModal
        open={Boolean(activeItem)}
        onClose={() => setActiveIndex(null)}
        title={activeItem?.title ?? 'Achievement Photo'}
        maxWidthClass="max-w-5xl"
      >
        {activeItem && activeIndex !== null && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
              <LazyImage
                src={activeItem.photoUrl}
                alt={activeItem.title}
                imgWidth={1600}
                fallbackType="sport"
                fallbackName={activeItem.title}
                wrapperClassName="w-full"
                loadingMinHeightClass="min-h-[260px] sm:min-h-[380px]"
                className="block w-full h-auto max-h-[75vh] object-contain mx-auto bg-slate-950/5"
              />
              {orderedAchievements.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous achievement photo"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev === null
                          ? null
                          : getPrevLightboxIndex(prev, orderedAchievements.length)
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-950/55 hover:bg-slate-950/80 text-white backdrop-blur-md border border-white/40 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next achievement photo"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev === null
                          ? null
                          : getNextLightboxIndex(prev, orderedAchievements.length)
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
                    {activeItem.year}
                  </span>
                  {orderedAchievements.length > 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {activeIndex + 1} / {orderedAchievements.length}
                      </span>
                    </>
                  )}
                </div>
                {activeItem.description && (
                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                    {activeItem.description}
                  </p>
                )}
              </div>

              {activeItem.photoUrl && (
                <button
                  type="button"
                  data-testid="download-achievement-hd-btn"
                  aria-label="Download HD achievement photo"
                  title="Download HD"
                  onClick={() =>
                    downloadMediaFile(activeItem.photoUrl, activeItem.title, 'image')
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
