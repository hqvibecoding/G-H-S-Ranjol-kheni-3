import React from 'react';

export function AcademicStatsSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading academic results">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass-surface rounded-2xl p-6 space-y-4">
            <div className="h-3 w-24 rounded skeleton-shimmer" />
            <div className="h-10 w-28 rounded skeleton-shimmer" />
            <div className="h-2 w-full rounded-full skeleton-shimmer" />
          </div>
        ))}
      </div>
      <div className="glass-surface rounded-3xl p-8 h-64 skeleton-shimmer" />
    </div>
  );
}

export function FacultySkeletonList() {
  return (
    <div className="space-y-12 sm:space-y-20" aria-busy="true" aria-label="Loading faculty profiles">
      {Array.from({ length: 3 }).map((_, i) => {
        const isRight = i % 2 === 1;
        return (
          <div
            key={i}
            className={`py-4 sm:py-6 border-b border-slate-200/60 last:border-b-0 flex flex-row items-center gap-4 sm:gap-8 lg:gap-16 ${
              isRight ? 'flex-row-reverse' : ''
            }`}
          >
            <div className="flex flex-col items-center shrink-0 w-28 sm:w-48 md:w-64">
              <div className="w-24 h-24 sm:w-44 sm:h-44 md:w-52 md:h-52 rounded-full skeleton-shimmer" />
              <div className="h-4 w-20 sm:w-36 rounded mt-3 skeleton-shimmer" />
            </div>
            <div className={`flex-1 min-w-0 space-y-2.5 sm:space-y-3 flex flex-col ${isRight ? 'items-end' : 'items-start'}`}>
              <div className="h-3 w-28 sm:w-48 rounded skeleton-shimmer" />
              <div className="h-3.5 sm:h-4 w-full rounded skeleton-shimmer" />
              <div className="h-3.5 sm:h-4 w-4/5 rounded skeleton-shimmer" />
              <div className="h-3 w-24 rounded mt-2 skeleton-shimmer" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function EventGallerySkeleton() {
  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-3 gap-x-8 gap-y-12"
      aria-busy="true"
      aria-label="Loading college events"
    >
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex flex-col items-center space-y-4">
          <div className="w-full flex items-center justify-between px-1">
            <div className="h-4 w-20 rounded skeleton-shimmer" />
            <div className="h-3.5 w-24 rounded skeleton-shimmer" />
          </div>
          <div className="relative h-56 sm:h-64 w-full flex items-end justify-center pb-4">
            <div className="w-28 h-36 sm:w-32 sm:h-40 rounded-[3px] -rotate-12 -translate-x-10 skeleton-shimmer border border-white shadow-sm" />
            <div className="w-28 h-36 sm:w-32 sm:h-40 rounded-[3px] rotate-12 translate-x-10 skeleton-shimmer border border-white shadow-sm" />
            <div className="absolute bottom-4 w-28 h-36 sm:w-32 sm:h-40 rounded-[3px] skeleton-shimmer border-2 border-white shadow-md" />
          </div>
          <div className="h-5 w-44 rounded skeleton-shimmer" />
          <div className="h-3.5 w-56 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function SportsSkeletonGrid() {
  return (
    <div
      className="space-y-8"
      aria-busy="true"
      aria-label="Loading sports achievements"
    >
      <div className="grid grid-cols-3 items-end gap-3 sm:gap-6 max-w-3xl mx-auto pt-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full skeleton-shimmer" />
          <div className="h-3.5 w-20 rounded skeleton-shimmer" />
          <div className="w-full h-24 sm:h-32 rounded-t-2xl skeleton-shimmer" />
        </div>
        <div className="flex flex-col items-center gap-3">
          <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-full skeleton-shimmer" />
          <div className="h-4 w-24 rounded skeleton-shimmer" />
          <div className="w-full h-36 sm:h-48 rounded-t-2xl skeleton-shimmer" />
        </div>
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full skeleton-shimmer" />
          <div className="h-3.5 w-20 rounded skeleton-shimmer" />
          <div className="w-full h-16 sm:h-24 rounded-t-2xl skeleton-shimmer" />
        </div>
      </div>
      <div className="max-w-3xl mx-auto space-y-2.5">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="glass-surface rounded-2xl h-16 w-full skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
}

export function StudentMemoriesSkeleton() {
  return (
    <div
      className="flex flex-nowrap items-start gap-5 sm:gap-7 overflow-hidden py-2"
      aria-busy="true"
      aria-label="Loading student stories"
    >
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex flex-col items-center space-y-2.5 shrink-0">
          <div className="p-[3px] rounded-full bg-red-200/80">
            <div className="p-[2px] rounded-full bg-white">
              <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-full skeleton-shimmer" />
            </div>
          </div>
          <div className="h-3 w-16 rounded skeleton-shimmer" />
          <div className="h-2.5 w-10 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function ModalBodySkeleton() {
  return (
    <div className="space-y-4 py-4" aria-busy="true" aria-label="Loading details">
      <div className="h-6 w-2/3 rounded skeleton-shimmer" />
      <div className="h-4 w-1/2 rounded skeleton-shimmer" />
      <div className="h-24 w-full rounded-xl skeleton-shimmer" />
      <div className="h-20 w-full rounded-xl skeleton-shimmer" />
    </div>
  );
}
