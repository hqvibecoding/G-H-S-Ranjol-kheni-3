import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Milestone } from 'lucide-react';
import type { TimelineMilestone } from '../../types/portal';
import { sortTimelineChronological } from '../../utils/portalLogic';

interface TimelineSectionProps {
  milestones: TimelineMilestone[];
  loading: boolean;
}

export function TimelineSection({ milestones, loading }: TimelineSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const sorted = useMemo(
    () => sortTimelineChronological(milestones),
    [milestones]
  );

  return (
    <section id="timeline" className="py-14 sm:py-20 scroll-mt-16 overflow-x-clip section-perf-contain">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl space-y-2.5 sm:space-y-3 mb-12 sm:mb-16"
        >
          <p className="text-[11px] sm:text-xs font-medium uppercase tracking-widest text-blue-800">
            Institutional Heritage
          </p>
          <h2 className="font-display section-headline-single font-semibold text-slate-950">
            School History &amp; Milestones
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Decades of founding ideals, campus growth, academic laurels, and the enduring spirit of our school community.
          </p>
        </motion.div>

        {loading ? (
          <div className="relative max-w-5xl mx-auto">
            <div
              className="absolute left-4 md:left-1/2 top-2 bottom-2 w-px bg-gradient-to-b from-blue-200 via-slate-300 to-blue-200 md:-translate-x-1/2"
              aria-hidden="true"
            />
            <div className="space-y-10 sm:space-y-12">
              {Array.from({ length: 4 }).map((_, i) => {
                const isRight = i % 2 === 1;
                return (
                  <div
                    key={i}
                    className={`relative flex items-start md:items-center ${
                      isRight ? 'md:flex-row-reverse' : 'md:flex-row'
                    }`}
                  >
                    <div
                      className="absolute left-4 md:left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-white border-2 border-slate-200 skeleton-shimmer z-10 mt-1 md:mt-0"
                      aria-hidden="true"
                    />
                    <div className="hidden md:block md:w-1/2" />
                    <div
                      className={`pl-12 md:pl-0 w-full md:w-1/2 ${
                        isRight ? 'md:pr-12' : 'md:pl-12'
                      }`}
                    >
                      <div className="glass-surface rounded-2xl p-6 space-y-3">
                        <div className="flex items-center gap-2">
                          <div className="h-4 w-14 rounded-md skeleton-shimmer" />
                          <div className="h-3.5 w-24 rounded-md skeleton-shimmer" />
                        </div>
                        <div className="h-6 w-2/3 rounded-lg skeleton-shimmer" />
                        <div className="space-y-2">
                          <div className="h-3.5 w-full rounded-md skeleton-shimmer" />
                          <div className="h-3.5 w-4/5 rounded-md skeleton-shimmer" />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : sorted.length === 0 ? (
          <div className="glass-surface rounded-3xl p-12 text-center text-slate-600">
            No historical milestones recorded yet.
          </div>
        ) : (
          <div className="relative max-w-5xl mx-auto">
            {/* Vertical Timeline Rail */}
            <div
              className="absolute left-4 md:left-1/2 top-2 bottom-2 w-px bg-gradient-to-b from-blue-200 via-slate-300 to-blue-200 md:-translate-x-1/2"
              aria-hidden="true"
            />

            <div className="space-y-10 sm:space-y-12">
              {sorted.map((item, idx) => {
                const isRight = idx % 2 === 1;
                return (
                  <motion.div
                    key={item.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 'some' }}
                    transition={{
                      duration: 0.42,
                      delay: (idx % 4) * 0.04,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`relative flex items-start md:items-center ${
                      isRight ? 'md:flex-row-reverse' : 'md:flex-row'
                    }`}
                  >
                    {/* Timeline Node Marker */}
                    <div
                      className="absolute left-4 md:left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-white border-2 border-blue-700 flex items-center justify-center shadow-sm z-10 mt-1 md:mt-0"
                      aria-hidden="true"
                    >
                      <Milestone className="w-3.5 h-3.5 text-blue-800" />
                    </div>

                    {/* Spacer on desktop for alternating side */}
                    <div className="hidden md:block md:w-1/2" />

                    {/* Alternating Card */}
                    <div
                      className={`pl-12 md:pl-0 w-full md:w-1/2 ${
                        isRight ? 'md:pr-12' : 'md:pl-12'
                      }`}
                    >
                      <div className="glass-surface rounded-2xl p-6 hover:bg-white/95 transition-colors space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono-tabular font-semibold text-blue-800 text-sm">
                            {item.year}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                        </div>
                        <h3 className="font-display text-2xl font-semibold text-slate-950">
                          {item.title}
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
