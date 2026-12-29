import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { Award, TrendingUp } from 'lucide-react';
import type { AcademicResult } from '../../types/portal';
import {
  getCurrentAcademicResult,
  sortAcademicResultsChronological,
} from '../../utils/portalLogic';
import { AcademicStatsSkeleton } from '../ui/Skeletons';

interface AcademicResultsSectionProps {
  results: AcademicResult[];
  loading: boolean;
}

function AnimatedNumber({
  value,
  decimals = 1,
  suffix = '%',
}: {
  value: number;
  decimals?: number;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 0.4 });
  const prefersReducedMotion = useReducedMotion();
  const [display, setDisplay] = useState<number>(prefersReducedMotion ? value : 0);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplay(value);
      return;
    }
    if (!isInView) return;

    let frameId = 0;
    const duration = 900;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(value * eased);
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [isInView, value, prefersReducedMotion]);

  return (
    <span ref={ref} className="font-mono-tabular">
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}

export function AcademicResultsSection({
  results,
  loading,
}: AcademicResultsSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const chronological = sortAcademicResultsChronological(results);
  const defaultCurrent = getCurrentAcademicResult(results);
  const [selectedYear, setSelectedYear] = useState<string>(
    defaultCurrent?.academicYear ?? ''
  );

  useEffect(() => {
    if (defaultCurrent && !results.some((r) => r.academicYear === selectedYear)) {
      setSelectedYear(defaultCurrent.academicYear);
    }
  }, [defaultCurrent, results, selectedYear]);

  const activeResult =
    results.find((r) => r.academicYear === selectedYear) ?? defaultCurrent;

  const streamCards = activeResult
    ? [
        {
          label: 'Overall Pass Rate',
          value: activeResult.overallPassPercentage,
          note: `${activeResult.distinctionCount} Distinction Scholars`,
          accent: 'bg-blue-700',
        },
        {
          label: 'Science Stream',
          value: activeResult.sciencePassPercentage,
          note: 'Physics · Chemistry · Math · Bio',
          accent: 'bg-slate-800',
        },
        {
          label: 'Commerce Stream',
          value: activeResult.commercePassPercentage,
          note: 'Accountancy · Economics · Finance',
          accent: 'bg-blue-500',
        },
        {
          label: 'Arts & Humanities',
          value: activeResult.artsPassPercentage,
          note: 'Literature · History · Civics',
          accent: 'bg-slate-600',
        },
      ]
    : [];

  return (
    <section id="academics" className="py-14 sm:py-20 scroll-mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12"
        >
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-medium uppercase tracking-widest text-blue-800">
              Academic Performance & Honors
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-950 headline-balance">
              Verified Institutional Results
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Multi-year cohort outcomes across Science, Commerce, and Arts faculties, maintained directly by college administration.
            </p>
          </div>

          {/* Academic Year Segmented Selector */}
          {chronological.length > 0 && (
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 border border-slate-200/80 self-start md:self-auto"
              role="tablist"
              aria-label="Select academic year"
            >
              {chronological.map((item) => {
                const isSelected = activeResult?.academicYear === item.academicYear;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedYear(item.academicYear)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium font-mono-tabular transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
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
          <AcademicStatsSkeleton />
        ) : !activeResult ? (
          <div className="glass-surface rounded-3xl p-10 text-center text-slate-600">
            No academic performance records have been published yet.
          </div>
        ) : (
          <div className="space-y-8">
            {/* 4 Stream Performance Glass Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {streamCards.map((card, idx) => (
                <motion.div
                  key={`${activeResult.academicYear}-${card.label}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.45,
                    delay: idx * 0.06,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="glass-surface rounded-2xl p-6 flex flex-col justify-between gap-4 hover:bg-white/90 transition-colors"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                      {card.label}
                    </p>
                    <div className="text-3xl sm:text-4xl font-semibold text-slate-950 mt-2">
                      <AnimatedNumber value={card.value} decimals={1} suffix="%" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div
                      className="h-2 w-full rounded-full bg-slate-100 overflow-hidden"
                      role="progressbar"
                      aria-valuenow={card.value}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={card.label}
                    >
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${Math.min(100, card.value)}%` }}
                        viewport={{ once: true, amount: 0.4 }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.85,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className={`h-full rounded-full ${card.accent}`}
                      />
                    </div>
                    <p className="text-xs text-slate-500">{card.note}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Year-Wise Comparison Chart & Highlights */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Year-wise Comparison Bar Visualization */}
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-7 glass-surface rounded-3xl p-6 sm:p-8 flex flex-col justify-between"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-slate-900">
                      Year-Wise Pass Comparison
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Stream-by-stream performance trajectory across recorded cohorts
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-blue-700" aria-hidden="true" />
                      Overall
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-slate-800" aria-hidden="true" />
                      Science
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-blue-400" aria-hidden="true" />
                      Commerce
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" aria-hidden="true" />
                      Arts
                    </span>
                  </div>
                </div>

                <div className="space-y-5">
                  {chronological.map((row) => {
                    const isFocused = row.academicYear === activeResult.academicYear;
                    return (
                      <div
                        key={row.id}
                        className={`p-3 rounded-2xl transition-colors ${
                          isFocused ? 'bg-blue-50/60 border border-blue-100' : 'border border-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="font-mono-tabular font-semibold text-slate-800">
                            {row.academicYear}
                            {row.isCurrent ? ' · Latest' : ''}
                          </span>
                          <span className="font-mono-tabular text-slate-600">
                            Overall {row.overallPassPercentage.toFixed(1)}% · {row.distinctionCount} Distinctions
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 items-end">
                          {[
                            { label: 'Overall', val: row.overallPassPercentage, cls: 'bg-blue-700' },
                            { label: 'Science', val: row.sciencePassPercentage, cls: 'bg-slate-800' },
                            { label: 'Commerce', val: row.commercePassPercentage, cls: 'bg-blue-400' },
                            { label: 'Arts', val: row.artsPassPercentage, cls: 'bg-slate-400' },
                          ].map((bar) => (
                            <div key={bar.label} className="space-y-1">
                              <div className="h-2 rounded-full bg-slate-200/70 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${bar.cls}`}
                                  style={{ width: `${Math.max(4, bar.val)}%` }}
                                />
                              </div>
                              <div className="flex justify-between text-[11px] text-slate-500 font-mono-tabular">
                                <span>{bar.label}</span>
                                <span>{bar.val.toFixed(1)}%</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>

              {/* Academic Honors Summary Card */}
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5 glass-surface-strong rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-800">
                    <Award className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Cohort Highlights · {activeResult.academicYear}
                    </p>
                    <h3 className="font-display text-2xl font-semibold text-slate-950 mt-1">
                      {activeResult.topScoreSummary}
                    </h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {activeResult.achievementsNote}
                  </p>
                </div>

                <div className="pt-5 border-t border-slate-200/80 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Distinction Honors</p>
                    <p className="font-mono-tabular text-2xl font-semibold text-slate-950">
                      <AnimatedNumber
                        value={activeResult.distinctionCount}
                        decimals={0}
                        suffix=" Scholars"
                      />
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-blue-800">
                    <TrendingUp className="w-4 h-4" aria-hidden="true" />
                    <span>Verified Academic Record</span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
