import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Calendar,
  Download,
  ExternalLink,
  Film,
  Maximize2,
  Play,
  X,
} from 'lucide-react';
import type { CollegeVideo } from '../../types/portal';
import { downloadMediaFile } from '../../utils/downloadMedia';
import { parseVideoSource, resolveVideoThumbnailUrl, sortVideos } from '../../utils/portalLogic';
import { GlassModal } from '../ui/GlassModal';
import { LazyImage } from '../ui/LazyImage';

interface VideosSectionProps {
  videos: CollegeVideo[];
  loading: boolean;
}

export function VideosSection({ videos, loading }: VideosSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeVideo, setActiveVideo] = useState<CollegeVideo | null>(null);
  const [fullScreenVideo, setFullScreenVideo] = useState<CollegeVideo | null>(null);
  const fullScreenVideoRef = useRef<HTMLVideoElement | null>(null);

  const orderedVideos = useMemo(() => sortVideos(videos), [videos]);

  const activeSource = useMemo(
    () => (activeVideo ? parseVideoSource(activeVideo.videoUrl) : null),
    [activeVideo]
  );

  const fullScreenSource = useMemo(
    () => (fullScreenVideo ? parseVideoSource(fullScreenVideo.videoUrl) : null),
    [fullScreenVideo]
  );

  const openFullVideo = useCallback((vid: CollegeVideo) => {
    setActiveVideo(null);
    setFullScreenVideo(vid);
  }, []);

  const closeFullVideo = useCallback(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    setFullScreenVideo(null);
  }, []);

  // Lock body scroll & close fullscreen overlay with Escape
  useEffect(() => {
    if (!fullScreenVideo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeFullVideo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [fullScreenVideo, closeFullVideo]);

  const handleRequestNativeFullscreen = useCallback(() => {
    const videoEl = fullScreenVideoRef.current;
    if (!videoEl) return;
    if (typeof videoEl.requestFullscreen === 'function') {
      void videoEl.requestFullscreen().catch(() => {});
    } else if (
      'webkitEnterFullscreen' in videoEl &&
      typeof (videoEl as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen === 'function'
    ) {
      (videoEl as HTMLVideoElement & { webkitEnterFullscreen: () => void }).webkitEnterFullscreen();
    }
  }, []);

  return (
    <section
      id="videos"
      className="py-14 sm:py-20 scroll-mt-16 overflow-x-clip section-perf-contain"
      data-testid="videos-section"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl space-y-2.5 sm:space-y-3 mb-10 sm:mb-12"
        >
          <p className="text-[11px] sm:text-xs font-medium uppercase tracking-widest text-blue-800">
            Campus Films &amp; Highlights
          </p>
          <h2 className="font-display section-headline-single font-semibold text-slate-950">
            Event Video Archive
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Watch and save highlights from our Annual Day, sports championships, cultural celebrations, and school life. Tap the Full View icon to watch full screen.
          </p>
        </motion.div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="rounded-3xl overflow-hidden border border-slate-200/70 bg-white/85 shadow-sm"
              >
                <div className="aspect-video w-full skeleton-shimmer" />
                <div className="p-5 space-y-3">
                  <div className="h-5 w-3/4 rounded-lg skeleton-shimmer" />
                  <div className="h-3.5 w-full rounded-md skeleton-shimmer" />
                  <div className="h-3.5 w-2/3 rounded-md skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : orderedVideos.length === 0 ? (
          <div className="glass-surface rounded-3xl p-12 text-center text-slate-600">
            No school event videos published yet.
          </div>
        ) : (
          <div
            className={`grid gap-6 sm:gap-8 ${
              orderedVideos.length === 1
                ? 'grid-cols-1 max-w-lg mx-auto'
                : orderedVideos.length === 2
                  ? 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
                  : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
            }`}
            data-testid="videos-grid"
          >
            {orderedVideos.map((vid, idx) => {
              const parsed = parseVideoSource(vid.videoUrl);
              const posterUrl = resolveVideoThumbnailUrl(vid);

              return (
                <motion.article
                  key={vid.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={{
                    duration: 0.4,
                    delay: (idx % 3) * 0.04,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="group flex flex-col"
                >
                  <div className="w-full h-full flex flex-col text-left rounded-3xl overflow-hidden glass-surface-strong border border-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_18px_36px_-14px_rgba(15,23,42,0.18),0_6px_14px_-6px_rgba(15,23,42,0.08)] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:shadow-[0_26px_46px_-14px_rgba(15,23,42,0.24)] active:scale-[0.99]">
                    <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                      <button
                        type="button"
                        onClick={() => setActiveVideo(vid)}
                        aria-label={`Play video: ${vid.title}`}
                        className="absolute inset-0 w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 cursor-pointer"
                      >
                        {posterUrl ? (
                          <LazyImage
                            src={posterUrl}
                            alt={`${vid.title} video thumbnail`}
                            fallbackType="event"
                            fallbackName={vid.eventName}
                            wrapperClassName="w-full h-full"
                            className="w-full h-full object-cover opacity-95 group-hover:scale-105 group-hover:opacity-100 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                          />
                        ) : parsed.kind === 'direct' ? (
                          <video
                            src={`${parsed.srcUrl}#t=0.5`}
                            preload="metadata"
                            muted
                            playsInline
                            className="w-full h-full object-cover opacity-95 group-hover:scale-105 group-hover:opacity-100 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none"
                          />
                        ) : (
                          <LazyImage
                            src={undefined}
                            alt={`${vid.title} video thumbnail`}
                            fallbackType="event"
                            fallbackName={vid.eventName}
                            wrapperClassName="w-full h-full"
                            className="w-full h-full object-cover opacity-95 group-hover:scale-105 group-hover:opacity-100 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                          />
                        )}
                        <div
                          className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/20 to-transparent"
                          aria-hidden="true"
                        />

                        {/* Centered Glass Play Button */}
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 flex items-center justify-center"
                        >
                          <span className="w-14 h-14 rounded-full bg-white/95 sm:bg-white/85 sm:backdrop-blur-md border border-white text-slate-950 flex items-center justify-center shadow-[0_12px_24px_-8px_rgba(15,23,42,0.42)] group-hover:scale-110 group-hover:bg-blue-700 group-hover:text-white group-hover:border-blue-600 transition-all duration-300">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </span>
                      </button>

                      <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/80 sm:bg-slate-950/65 sm:backdrop-blur-md text-white text-[11px] font-medium">
                        <Film className="w-3 h-3" aria-hidden="true" />
                        <span>{vid.eventName}</span>
                      </div>

                      {/* Round Glass Full View Icon Button (matches Academic Results) */}
                      <button
                        type="button"
                        data-testid={`open-video-card-fullscreen-btn-${idx}`}
                        aria-label={`Full view video: ${vid.title}`}
                        title="Full Video"
                        onClick={(e) => {
                          e.stopPropagation();
                          openFullVideo(vid);
                        }}
                        className="absolute bottom-3 left-3 z-20 inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-950/50 hover:bg-slate-950/78 text-white backdrop-blur-2xl border border-white/60 shadow-[0_10px_28px_rgba(15,23,42,0.42),inset_0_1px_0_rgba(255,255,255,0.65)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                      >
                        <Maximize2 className="w-[17px] h-[17px]" aria-hidden="true" />
                      </button>

                      <div className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/90 text-slate-900 font-mono-tabular text-[11px] font-semibold">
                        <Calendar className="w-3 h-3 text-blue-700" aria-hidden="true" />
                        <span>{vid.year}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveVideo(vid)}
                      className="p-5 flex-1 flex flex-col justify-between gap-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                    >
                      <h3 className="font-display text-xl font-semibold text-slate-950 leading-snug group-hover:text-blue-900 transition-colors">
                        {vid.title}
                      </h3>
                      {vid.description && (
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">
                          {vid.description}
                        </p>
                      )}
                    </button>
                  </div>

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

      {/* Video Player Modal */}
      <GlassModal
        open={Boolean(activeVideo)}
        onClose={() => setActiveVideo(null)}
        title={activeVideo?.title ?? 'Event Video'}
        maxWidthClass="max-w-4xl"
      >
        {activeVideo && activeSource && (
          <div className="space-y-4">
            <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-200/80 shadow-lg">
              {activeSource.kind === 'youtube' || activeSource.kind === 'vimeo' ? (
                <iframe
                  src={activeSource.embedUrl}
                  title={activeVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              ) : activeSource.kind === 'direct' ? (
                <video
                  src={activeSource.srcUrl}
                  poster={resolveVideoThumbnailUrl(activeVideo)}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300 text-sm p-6 text-center">
                  Unable to play this video link. Please verify the URL in the Admin Panel.
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-blue-800">{activeVideo.eventName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{activeVideo.year}</span>
              </div>

              <div className="inline-flex items-center gap-2.5">
                <button
                  type="button"
                  data-testid="open-video-fullscreen-btn"
                  aria-label="Full view video"
                  title="Full Video"
                  onClick={() => openFullVideo(activeVideo)}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-slate-950/60 hover:bg-slate-950/85 text-white backdrop-blur-2xl border border-white/60 shadow-[0_10px_28px_rgba(15,23,42,0.28),inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
                >
                  <Maximize2 className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>

                {activeSource.kind === 'direct' ? (
                  <button
                    type="button"
                    data-testid="download-video-hd-btn"
                    aria-label="Download HD video"
                    title="Download HD"
                    onClick={() =>
                      downloadMediaFile(activeSource.srcUrl, activeVideo.title, 'video')
                    }
                    className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-blue-600/85 hover:bg-blue-700 text-white backdrop-blur-2xl border border-white/60 shadow-[0_10px_28px_rgba(29,78,216,0.38),inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
                  >
                    <Download className="w-[18px] h-[18px]" aria-hidden="true" />
                  </button>
                ) : activeSource.kind === 'youtube' || activeSource.kind === 'vimeo' ? (
                  <a
                    href={activeVideo.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="open-video-hd-link"
                    aria-label="Open HD video"
                    title="Open HD Video"
                    className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-blue-600/85 hover:bg-blue-700 text-white backdrop-blur-2xl border border-white/60 shadow-[0_10px_28px_rgba(29,78,216,0.38),inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <ExternalLink className="w-[18px] h-[18px]" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </div>

            {activeVideo.description && (
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                {activeVideo.description}
              </p>
            )}
          </div>
        )}
      </GlassModal>

      {/* Edge-to-Edge Full Video Overlay */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {fullScreenVideo && fullScreenSource && (
              <motion.div
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="fixed inset-0 z-[100] bg-slate-950 flex flex-col"
                role="dialog"
                aria-modal="true"
                aria-label={`Full video: ${fullScreenVideo.title}`}
                data-testid="video-fullscreen-overlay"
              >
                {/* Top floating controls */}
                <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-gradient-to-b from-black/80 to-transparent shrink-0">
                  <div className="min-w-0">
                    <h2 className="font-display text-lg sm:text-2xl font-semibold text-white truncate">
                      {fullScreenVideo.title}
                    </h2>
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <span>{fullScreenVideo.eventName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{fullScreenVideo.year}</span>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-2 shrink-0">
                    {fullScreenSource.kind === 'direct' && (
                      <>
                        <button
                          type="button"
                          onClick={handleRequestNativeFullscreen}
                          aria-label="Expand native fullscreen"
                          title="Fullscreen"
                          className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white backdrop-blur-xl border border-white/35 transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                        >
                          <Maximize2 className="w-[17px] h-[17px]" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadMediaFile(fullScreenSource.srcUrl, fullScreenVideo.title, 'video')
                          }
                          aria-label="Download HD video"
                          title="Download HD"
                          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-blue-600/85 hover:bg-blue-500 text-white backdrop-blur-xl border border-white/40 transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                        >
                          <Download className="w-[17px] h-[17px]" aria-hidden="true" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      data-testid="close-video-fullscreen-btn"
                      onClick={closeFullVideo}
                      aria-label="Close full video"
                      title="Close"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/15 hover:bg-white/28 text-white backdrop-blur-xl border border-white/40 transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                    >
                      <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Full Video Stage */}
                <div className="flex-1 min-h-0 flex items-center justify-center px-2 pb-4 sm:px-6 sm:pb-6">
                  {fullScreenSource.kind === 'youtube' || fullScreenSource.kind === 'vimeo' ? (
                    <iframe
                      src={fullScreenSource.embedUrl}
                      title={fullScreenVideo.title}
                      className="w-full h-full max-w-[1600px] rounded-xl border-0 bg-black"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                      allowFullScreen
                    />
                  ) : fullScreenSource.kind === 'direct' ? (
                    <video
                      ref={fullScreenVideoRef}
                      src={fullScreenSource.srcUrl}
                      poster={resolveVideoThumbnailUrl(fullScreenVideo)}
                      controls
                      autoPlay
                      playsInline
                      preload="metadata"
                      className="w-full h-full max-w-full max-h-full object-contain bg-black rounded-lg"
                    />
                  ) : (
                    <p className="text-slate-300 text-sm text-center px-6">
                      Unable to play this video link. Please verify the URL in the Admin Panel.
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
}
