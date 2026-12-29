import React, { useState } from 'react';
import { ImageOff, MapPin, MousePointerClick } from 'lucide-react';
import { getNextHeroIndex } from '../../utils/portalLogic';
import { LazyImage } from '../ui/LazyImage';

interface AdminHeroPreviewProps {
  collegeName: string;
  tagline?: string;
  images: string[];
}

export function AdminHeroPreview({ collegeName, tagline, images }: AdminHeroPreviewProps) {
  const safeImages = images.map((u) => u.trim()).filter(Boolean);
  const [idx, setIdx] = useState(0);
  const safeIdx = idx < safeImages.length ? idx : 0;

  const handleCycle = () => {
    if (safeImages.length <= 1) return;
    setIdx((prev) => getNextHeroIndex(prev, safeImages.length));
  };

  if (safeImages.length === 0) {
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-800">Live Hero Preview</p>
          <span className="text-[11px] text-slate-500 font-mono-tabular">0 photos</span>
        </div>
        <div className="relative w-full aspect-[16/7] min-h-[190px] rounded-2xl overflow-hidden border border-dashed border-slate-300 bg-gradient-to-br from-slate-50 via-blue-50/70 to-indigo-50/60 flex items-center justify-between px-6 sm:px-8">
          <div className="max-w-lg">
            <h4 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950 leading-tight">
              {collegeName || 'Your College Name'}
            </h4>
            {tagline?.trim() && (
              <p className="text-xs sm:text-sm font-medium text-slate-700 mt-1 line-clamp-2">
                {tagline}
              </p>
            )}
            <p className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 mt-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-900 shrink-0" aria-hidden="true" />
              <span>Ranjol Kheni, Tq &amp; Dist. Bidar</span>
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/80 border border-slate-200 text-xs font-medium text-slate-600">
            <ImageOff className="w-4 h-4 text-slate-400" aria-hidden="true" />
            <span>No hero photo set</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-800">
          Live Hero Preview (Click to Cycle)
        </p>
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-mono-tabular">
          <MousePointerClick className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
          Photo {safeIdx + 1} of {safeImages.length}
        </span>
      </div>

      <button
        type="button"
        onClick={handleCycle}
        aria-label="Preview next hero image"
        className="relative w-full aspect-[16/7] min-h-[190px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 text-left shadow-sm group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <LazyImage
          src={safeImages[safeIdx]}
          alt="Hero preview"
          fallbackType="campus"
          fallbackName={collegeName || 'College Campus'}
          wrapperClassName="w-full h-full"
          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-white/45 via-white/20 to-[#F8FAFD]/90"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_75%_70%_at_22%_50%,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.52)_42%,transparent_76%)]"
          aria-hidden="true"
        />

        <div className="absolute inset-0 flex flex-col justify-center px-6 sm:px-8 max-w-lg">
          <h4 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950 leading-tight drop-shadow-[0_1px_12px_rgba(255,255,255,1)]">
            {collegeName || 'Your College Name'}
          </h4>
          {tagline?.trim() && (
            <p className="text-xs sm:text-sm font-medium text-slate-800 mt-1 line-clamp-2 drop-shadow-[0_1px_10px_rgba(255,255,255,0.95)]">
              {tagline}
            </p>
          )}
          <p className="inline-flex items-center gap-1 text-xs font-medium text-slate-800 mt-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-900 shrink-0" aria-hidden="true" />
            <span>Ranjol Kheni, Tq &amp; Dist. Bidar</span>
          </p>
        </div>

        {safeImages.length > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/70 backdrop-blur-md border border-white">
            {safeImages.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === safeIdx ? 'w-5 bg-slate-900' : 'w-1.5 bg-slate-500/45'
                }`}
              />
            ))}
          </div>
        )}
      </button>
    </div>
  );
}
