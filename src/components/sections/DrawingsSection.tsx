import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Image as ImageIcon,
  Play,
} from 'lucide-react';
import type { DrawingItem } from '../../types/portal';
import { downloadMediaFile } from '../../utils/downloadMedia';
import {
  filterDrawingsByType,
  getNextLightboxIndex,
  getPrevLightboxIndex,
  parseVideoSource,
  resolveVideoThumbnailUrl,
} from '../../utils/portalLogic';
import { GlassModal } from '../ui/GlassModal';
import { LazyImage } from '../ui/LazyImage';

interface DrawingsSectionProps {
  drawings: DrawingItem[];
  loading: boolean;
}

type DrawingFilter = 'all' | 'image' | 'video';

export function DrawingsSection({ drawings, loading }: DrawingsSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [filter, setFilter] = useState<DrawingFilter>('all');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const photoCount = useMemo(
    () => drawings.filter((d) => d.mediaType === 'image').length,
    [drawings]
  );
  const videoCount = useMemo(
    () => drawings.filter((d) => d.mediaType === 'video').length,
    [drawings]
  );

  const filteredDrawings = useMemo(
    () => filterDrawingsByType(drawings, filter),
    [drawings, filter]
  );

  useEffect(() => {
    setActiveIndex(null);
  }, [filter]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && filteredDrawings.length > 1) {
        setActiveIndex((prev) =>
          prev === null ? null : getNextLightboxIndex(prev, filteredDrawings.length)
        );
      } else if (e.key === 'ArrowLeft' && filteredDrawings.length > 1) {
        setActiveIndex((prev) =>
          prev === null ? null : getPrevLightboxIndex(prev, filteredDrawings.length)
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filteredDrawings.length]);

  const activeItem =
    activeIndex !== null ? filteredDrawings[activeIndex] ?? null : null;
  const activeVideoParsed =
    activeItem?.mediaType === 'video' ? parseVideoSource(activeItem.mediaUrl) : null;

  const filterOptions: { id: DrawingFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All Works', count: drawings.length },
    { id: 'image', label: 'Photos', count: photoCount },
    { id: 'video', label: 'Videos', count: videoCount },
  ];

  return (
    <section
      id="drawings"
      className="py-14 sm:py-20 scroll-mt-16 overflow-x-clip section-perf-contain"
      data-testid="drawings-section"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10 sm:mb-12"
        >
          <div className="max-w-2xl space-y-2.5 sm:space-y-3">
            <p className="text-[11px] sm:text-xs font-medium uppercase tracking-widest text-blue-800">
              Fine Arts &amp; Student Studio
            </p>
            <h2 className="font-display section-headline-single font-semibold text-slate-950">
              Drawing Gallery
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Explore sketches, paintings, and art videos created by our students. Select any artwork to open it full screen and download in HD.
            </p>
          </div>

          {drawings.length > 0 && (
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 self-start md:self-auto"
              role="tablist"
              aria-label="Filter drawings by media type"
              data-testid="drawings-filter-tabs"
            >
              {filterOptions.map((opt) => {
                const isSelected = filter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-testid={`drawings-filter-${opt.id}`}
                    onClick={() => setFilter(opt.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isSelected
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </motion.div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-3xl overflow-hidden border border-slate-200/70 bg-white/90 shadow-sm"
              >
                <div className="aspect-[4/3] w-full skeleton-shimmer" />
                <div className="p-5 space-y-2.5">
                  <div className="h-3.5 w-32 rounded skeleton-shimmer" />
                  <div className="h-6 w-3/4 rounded skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredDrawings.length === 0 ? (
          <div className="glass-surface rounded-3xl p-12 text-center text-slate-600">
            {filter === 'video'
              ? 'No drawing videos uploaded yet.'
              : filter === 'image'
              ? 'No drawing photos uploaded yet.'
              : 'No student drawings published yet.'}
          </div>
        ) : (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8"
            data-testid="drawings-grid"
          >
            {filteredDrawings.map((item, idx) => {
              const isVideo = item.mediaType === 'video';
              const parsed = isVideo ? parseVideoSource(item.mediaUrl) : null;
              const videoPoster = isVideo
                ? resolveVideoThumbnailUrl({
                    videoUrl: item.mediaUrl,
                    thumbnailUrl: item.thumbnailUrl,
                  })
                : undefined;

              return (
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
                    data-testid={`drawing-card-${idx}`}
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Open drawing ${isVideo ? 'video' : 'photo'}: ${item.title}`}
                    className="w-full h-full flex flex-col text-left rounded-3xl overflow-hidden glass-surface-strong border border-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_18px_36px_-14px_rgba(15,23,42,0.16),0_6px_14px_-6px_rgba(15,23,42,0.07)] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:shadow-[0_26px_46px_-14px_rgba(15,23,42,0.22)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                      {isVideo ? (
                        videoPoster ? (
                          <LazyImage
                            src={videoPoster}
                            alt={item.title}
                            imgWidth={720}
                            fallbackType="event"
                            fallbackName={item.title}
                            wrapperClassName="w-full h-full"
                            className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                          />
                        ) : parsed?.kind === 'direct' ? (
                          <video
                            src={`${parsed.srcUrl}#t=0.5`}
                            preload="metadata"
                            muted
                            playsInline
                            className="w-full h-full object-cover pointer-events-none transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                          />
                        ) : (
                          <LazyImage
                            src={undefined}
                            alt={item.title}
                            fallbackType="event"
                            fallbackName={item.title}
                            wrapperClassName="w-full h-full"
                            className="w-full h-full object-cover"
                          />
                        )
                      ) : (
                        <LazyImage
                          src={item.mediaUrl}
                          alt={item.title}
                          imgWidth={720}
                          fallbackType="event"
                          fallbackName={item.title}
                          wrapperClassName="w-full h-full"
                          className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                        />
                      )}

                      {isVideo && (
                        <>
                          <div
                            className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/15 to-transparent"
                            aria-hidden="true"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 flex items-center justify-center"
                          >
                            <span className="w-13 h-13 rounded-full bg-white/95 sm:bg-white/85 sm:backdrop-blur-md border border-white text-slate-950 flex items-center justify-center shadow-[0_12px_24px_-8px_rgba(15,23,42,0.42)] group-hover:scale-110 group-hover:bg-blue-700 group-hover:text-white group-hover:border-blue-600 transition-all duration-300">
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </span>
                          </span>
                        </>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-2">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 font-medium text-blue-800">
                            {isVideo ? (
                              <Film className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {isVideo ? 'Video' : 'Artwork'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{item.year}</span>
                          {item.artistName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.artistName}</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-xl font-semibold text-slate-950 leading-snug group-hover:text-blue-900 transition-colors">
                          {item.title}
                        </h3>
                        {item.medium && (
                          <p className="text-xs text-slate-500">{item.medium}</p>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2 pt-1">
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
              );
            })}
          </div>
        )}
      </div>

      {/* Professional Drawing Photo & Video Popup Viewer */}
      <GlassModal
        open={Boolean(activeItem)}
        onClose={() => setActiveIndex(null)}
        title={activeItem?.title ?? 'Drawing Gallery'}
        maxWidthClass="max-w-5xl"
      >
        {activeItem && activeIndex !== null && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-slate-950/95 border border-slate-200/80 shadow-lg flex items-center justify-center">
              {activeItem.mediaType === 'video' ? (
                activeVideoParsed?.kind === 'direct' ? (
                  <video
                    key={activeItem.id}
                    src={activeVideoParsed.srcUrl}
                    poster={resolveVideoThumbnailUrl({
                      videoUrl: activeItem.mediaUrl,
                      thumbnailUrl: activeItem.thumbnailUrl,
                    })}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full max-h-[75vh] aspect-video object-contain bg-black"
                  />
                ) : activeVideoParsed?.kind === 'youtube' ||
                  activeVideoParsed?.kind === 'vimeo' ? (
                  <iframe
                    src={activeVideoParsed.embedUrl}
                    title={activeItem.title}
                    className="w-full aspect-video border-0"
                    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                ) : (
                  <div className="p-10 text-sm text-slate-300 text-center">
                    Unable to play this drawing video.
                  </div>
                )
              ) : (
                <LazyImage
                  src={activeItem.mediaUrl}
                  alt={activeItem.title}
                  imgWidth={1600}
                  fallbackType="event"
                  fallbackName={activeItem.title}
                  wrapperClassName="w-full bg-slate-50"
                  loadingMinHeightClass="min-h-[260px] sm:min-h-[380px]"
                  className="block w-full h-auto max-h-[75vh] object-contain mx-auto"
                />
              )}

              {filteredDrawings.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous drawing"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev === null
                          ? null
                          : getPrevLightboxIndex(prev, filteredDrawings.length)
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-950/60 hover:bg-slate-950/85 text-white backdrop-blur-md border border-white/40 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next drawing"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev === null
                          ? null
                          : getNextLightboxIndex(prev, filteredDrawings.length)
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-950/60 hover:bg-slate-950/85 text-white backdrop-blur-md border border-white/40 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-blue-800">
                    {activeItem.mediaType === 'video' ? 'Drawing Video' : 'Drawing Photo'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{activeItem.year}</span>
                  {activeItem.artistName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{activeItem.artistName}</span>
                    </>
                  )}
                  {activeItem.medium && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{activeItem.medium}</span>
                    </>
                  )}
                  {filteredDrawings.length > 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {activeIndex + 1} / {filteredDrawings.length}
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

              {activeItem.mediaUrl && (
                <button
                  type="button"
                  data-testid="download-drawing-hd-btn"
                  aria-label="Download HD drawing"
                  title="Download HD"
                  onClick={() =>
                    downloadMediaFile(
                      activeItem.mediaUrl,
                      activeItem.title,
                      activeItem.mediaType === 'video' ? 'video' : 'image'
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
