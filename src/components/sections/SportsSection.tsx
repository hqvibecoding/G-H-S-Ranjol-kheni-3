import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Award, Crown, Download, TrendingUp, Trophy } from 'lucide-react';
import type { SportsAchievement } from '../../types/portal';
import { downloadMediaFile } from '../../utils/downloadMedia';
import { sortSportsByLeaderboard } from '../../utils/portalLogic';
import { GlassModal } from '../ui/GlassModal';
import { LazyImage } from '../ui/LazyImage';
import { SportsSkeletonGrid } from '../ui/Skeletons';

interface SportsSectionProps {
  sports: SportsAchievement[];
  loading: boolean;
}

export function SportsSection({ sports, loading }: SportsSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeSport, setActiveSport] = useState<SportsAchievement | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(sports.map((s) => s.category)));
    return ['All', ...unique];
  }, [sports]);

  const ranked = useMemo(() => {
    const filtered =
      selectedCategory === 'All'
        ? sports
        : sports.filter((s) => s.category === selectedCategory);
    return sortSportsByLeaderboard(filtered);
  }, [sports, selectedCategory]);

  const firstPlace = ranked[0] ?? null;
  const secondPlace = ranked[1] ?? null;
  const thirdPlace = ranked[2] ?? null;
  const risingHonorees = ranked.slice(3);

  const renderPodiumSpot = (
    item: SportsAchievement | null,
    place: 1 | 2 | 3
  ) => {
    if (!item) {
      return <div key={`empty-podium-${place}`} aria-hidden="true" />;
    }

    const isFirst = place === 1;
    const isSecond = place === 2;

    const ringBorder = isFirst
      ? 'border-amber-400 ring-4 ring-amber-100/80'
      : isSecond
        ? 'border-slate-300 ring-2 ring-slate-100'
        : 'border-orange-300 ring-2 ring-orange-100/70';

    const badgeBg = isFirst
      ? 'bg-amber-500 text-white'
      : isSecond
        ? 'bg-slate-600 text-white'
        : 'bg-orange-700 text-white';

    const pedestalStyle = isFirst
      ? 'h-36 sm:h-48 bg-gradient-to-b from-amber-100/95 via-amber-50/65 to-white/35 border-amber-300/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_-6px_18px_-8px_rgba(217,119,6,0.2)]'
      : isSecond
        ? 'h-24 sm:h-32 bg-gradient-to-b from-slate-200/95 via-slate-100/65 to-white/35 border-slate-300/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_-5px_16px_-8px_rgba(15,23,42,0.14)]'
        : 'h-16 sm:h-24 bg-gradient-to-b from-orange-100/95 via-orange-50/60 to-white/35 border-orange-300/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_-4px_14px_-8px_rgba(194,65,12,0.16)]';

    return (
      <div
        key={item.id}
        className="flex flex-col items-center text-center"
      >
        <button
          type="button"
          onClick={() => setActiveSport(item)}
          className="group flex flex-col items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-2xl p-1"
        >
          {isFirst && (
            <Crown
              className="w-5 h-5 sm:w-6 sm:h-6 text-amber-500 mb-1.5 drop-shadow-xs"
              aria-hidden="true"
            />
          )}

          <div className="relative flex flex-col items-center mb-3.5">
            <div className="relative -translate-y-2 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-3.5 group-hover:scale-[1.05]">
              <div
                className={`rounded-full overflow-hidden bg-white border-[3px] shadow-[0_20px_34px_-10px_rgba(15,23,42,0.28),0_6px_14px_-4px_rgba(15,23,42,0.14)] ${ringBorder} ${
                  isFirst
                    ? 'w-20 h-20 sm:w-28 sm:h-28'
                    : 'w-16 h-16 sm:w-20 sm:h-20'
                }`}
              >
                <LazyImage
                  src={item.playerPhotoUrl || item.awardPhotoUrl}
                  alt={`${item.playerName} — ${item.rank}`}
                  imgWidth={320}
                  fallbackType="sport"
                  fallbackName={item.playerName}
                  wrapperClassName="w-full h-full"
                  className="w-full h-full object-cover object-top"
                />
              </div>

              <span
                className={`absolute -bottom-1 -right-1 w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 border-white shadow-sm flex items-center justify-center font-mono-tabular text-xs font-bold ${badgeBg}`}
              >
                {place}
              </span>
            </div>

            <div
              aria-hidden="true"
              className={`floating-ground-shadow rounded-full mt-1 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-85 group-hover:opacity-75 ${
                isFirst ? 'w-18 h-2.5 sm:w-24 sm:h-3' : 'w-14 h-2 sm:w-16 sm:h-2.5'
              }`}
            />
          </div>

          <h3
            className={`font-display font-semibold text-slate-950 leading-tight group-hover:text-blue-900 transition-colors ${
              isFirst ? 'text-lg sm:text-2xl' : 'text-sm sm:text-lg'
            }`}
          >
            {item.playerName}
          </h3>
          <p className="text-[11px] sm:text-xs font-medium text-blue-800 mt-1">
            {item.category} · {item.year}
          </p>
          <p className="text-[11px] text-slate-500 line-clamp-1 max-w-full sm:max-w-[200px] mt-0.5 mb-3">
            {item.course || item.competitionName}
          </p>
        </button>

        {/* Elevated Frosted Podium Pedestal */}
        <button
          type="button"
          onClick={() => setActiveSport(item)}
          aria-label={`Inspect ${place === 1 ? '1st' : place === 2 ? '2nd' : '3rd'} place citation for ${item.playerName}`}
          className={`w-full rounded-t-2xl border border-b-0 flex items-start justify-center pt-3 transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${pedestalStyle}`}
        >
          <span className="font-mono-tabular text-xs font-semibold text-slate-700 uppercase tracking-wider">
            {place === 1 ? '1st' : place === 2 ? '2nd' : '3rd'}
          </span>
        </button>
      </div>
    );
  };

  return (
    <section id="sports" className="py-14 sm:py-20 scroll-mt-16 overflow-x-clip section-perf-contain">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-5 sm:space-y-6 mb-10 sm:mb-12"
        >
          <div className="max-w-2xl space-y-2.5 sm:space-y-3">
            <p className="text-[11px] sm:text-xs font-medium uppercase tracking-widest text-blue-800">
              Athletics &amp; Championship Honors
            </p>
            <h2 className="font-display section-headline-single font-semibold text-slate-950">
              Sports &amp; Achievements
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Verified 1st, 2nd, and 3rd podium honors alongside school championship finalists across District, State, and Inter-School meets.
            </p>
          </div>

          <div className="flex justify-center w-full">
            <div className="glass-cut-bar-shell">
              <div className="glass-cut-bar p-1 max-w-full">
                <div
                  className="glass-cut-scroll-mask flex flex-nowrap items-center gap-0.5 px-1.5 sm:px-0 w-fit max-w-full overflow-x-auto hide-scrollbar"
                  role="tablist"
                  aria-label="Filter sports by discipline"
                  data-testid="sports-filter-bar"
                >
                  {categories.map((cat) => {
                    const isSelected = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={(e) => {
                          setSelectedCategory(cat);
                          e.currentTarget.scrollIntoView({
                            behavior: prefersReducedMotion ? 'auto' : 'smooth',
                            inline: 'center',
                            block: 'nearest',
                          });
                        }}
                        className={`relative glass-cut-tab px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          isSelected
                            ? 'text-slate-950 font-semibold'
                            : 'text-slate-600 font-medium hover:text-slate-950'
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="sports-active-cut-tab"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { type: 'spring', stiffness: 420, damping: 32, mass: 0.7 }
                            }
                            aria-hidden="true"
                            className="glass-cut-tab glass-cut-tab-active-bg absolute inset-0 pointer-events-none"
                          />
                        )}
                        <span className="relative z-10">{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {loading ? (
          <SportsSkeletonGrid />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedCategory}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              {ranked.length === 0 ? (
                <div className="glass-surface rounded-3xl p-12 text-center text-slate-600">
                  No championship records found in this discipline yet.
                </div>
              ) : (
                <div className="space-y-10">
                  {/* Championship Top 3 Podium (2nd Left, 1st Center Tallest, 3rd Right) */}
                  <div
                    className="grid grid-cols-3 items-end gap-3 sm:gap-6 max-w-3xl mx-auto pt-4 border-b border-slate-200/80"
                    data-testid="championship-podium"
                  >
                    {renderPodiumSpot(secondPlace, 2)}
                    {renderPodiumSpot(firstPlace, 1)}
                    {renderPodiumSpot(thirdPlace, 3)}
                  </div>

                  {/* #4+ Rising Honorees List (Strictly no likes) */}
                  {risingHonorees.length > 0 && (
                    <div className="max-w-3xl mx-auto space-y-3" data-testid="championship-list">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-500 pb-1">
                        <TrendingUp className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                        <span>Championship Standings</span>
                      </div>

                      <div className="space-y-2.5">
                        {risingHonorees.map((item, idx) => {
                          const rankNumber = idx + 4;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setActiveSport(item)}
                              className="w-full glass-surface hover:bg-white rounded-2xl px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 text-left transition-[background-color,transform] duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                            >
                              <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                                <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-slate-500 w-7 shrink-0">
                                  #{rankNumber}
                                </span>

                                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0 shadow-[0_6px_12px_-4px_rgba(15,23,42,0.18)]">
                                  <LazyImage
                                    src={item.playerPhotoUrl || item.awardPhotoUrl}
                                    alt={item.playerName}
                                    fallbackType="sport"
                                    fallbackName={item.playerName}
                                    wrapperClassName="w-full h-full"
                                    className="w-full h-full object-cover object-top"
                                  />
                                </div>

                                <div className="min-w-0">
                                  <p className="font-display text-lg sm:text-xl font-semibold text-slate-950 truncate">
                                    {item.playerName}
                                  </p>
                                  <p className="text-xs text-slate-500 truncate">
                                    {item.category}
                                    {item.course ? ` · ${item.course}` : ` · ${item.competitionName}`}
                                  </p>
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <p className="text-xs font-medium text-blue-800 whitespace-nowrap">
                                  {item.level}
                                </p>
                                <p className="font-mono-tabular text-[11px] text-slate-500">
                                  {item.year}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* Sports Citation & Award Popup */}
      <GlassModal
        open={Boolean(activeSport)}
        onClose={() => setActiveSport(null)}
        title={activeSport?.playerName ?? 'Championship Citation'}
        maxWidthClass="max-w-2xl"
      >
        {activeSport && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">Athlete / Squad</p>
                  {activeSport.playerPhotoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadMediaFile(
                          activeSport.playerPhotoUrl!,
                          `${activeSport.playerName}_sport`,
                          'image'
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-800 hover:text-blue-950 cursor-pointer"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      Download HD
                    </button>
                  )}
                </div>
                <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                  <LazyImage
                    src={activeSport.playerPhotoUrl}
                    alt={activeSport.playerName}
                    fallbackType="sport"
                    fallbackName={activeSport.playerName}
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">Award &amp; Ceremony</p>
                  {(activeSport.awardPhotoUrl || activeSport.playerPhotoUrl) && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadMediaFile(
                          activeSport.awardPhotoUrl || activeSport.playerPhotoUrl!,
                          `${activeSport.playerName}_award`,
                          'image'
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-800 hover:text-blue-950 cursor-pointer"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      Download HD
                    </button>
                  )}
                </div>
                <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                  <LazyImage
                    src={activeSport.awardPhotoUrl || activeSport.playerPhotoUrl}
                    alt={`${activeSport.competitionName} award`}
                    fallbackType="sport"
                    fallbackName={activeSport.rank}
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-blue-800">{activeSport.category}</span>
                {activeSport.course && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700">{activeSport.course}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{activeSport.level} Championship</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{activeSport.year}</span>
              </div>
              <h3 className="font-display text-2xl font-semibold text-slate-950">
                {activeSport.competitionName}
              </h3>
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-blue-800 pt-1">
                <Trophy className="w-4 h-4" aria-hidden="true" />
                <span>{activeSport.rank}</span>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
                <Award className="w-4 h-4 text-blue-700" aria-hidden="true" />
                Verified Accomplishment Details
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {activeSport.verifiedDetails}
              </p>
            </div>
          </div>
        )}
      </GlassModal>
    </section>
  );
}
