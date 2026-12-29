import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Calendar, Download, ExternalLink, Film, Play } from 'lucide-react';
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

  const orderedVideos = useMemo(() => sortVideos(videos), [videos]);

  const activeSource = useMemo(
    () => (activeVideo ? parseVideoSource(activeVideo.videoUrl) : null),
    [activeVideo]
  );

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
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl space-y-2.5 sm:space-y-3 mb-10 sm:mb-12"
        >
          <p className="text-[11px] sm:text-xs font-medium uppercase tracking-widest text-blue-800">
            Campus Films &amp; Highlights
          </p>
          <h2 className="font-display section-headline-single font-semibold text-slate-950">
            Event Video Archive
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Watch and save highlights from our Annual Day, sports championships, cultural celebrations, and school life.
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
                    onClick={() => setActiveVideo(vid)}
                    aria-label={`Play video: ${vid.title}`}
                    className="w-full h-full flex flex-col text-left rounded-3xl overflow-hidden glass-surface-strong border border-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_18px_36px_-14px_rgba(15,23,42,0.18),0_6px_14px_-6px_rgba(15,23,42,0.08)] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:shadow-[0_26px_46px_-14px_rgba(15,23,42,0.24)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                      {posterUrl ? (
                        <LazyImage
                          src={posterUrl}
                          alt={`${vid.title} video thumbnail`}
                          fallbackType="event"
                          fallbackName={vid.eventName}
                          wrapperClassName="w-full h-full"
                          className="w-full h-full object-cover opacity-95 group-hover:scale-105 group-hover:opacity-100 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                        />
                      ) : parsed.kind === 'direct' ? (
                        <video
                          src={`${parsed.srcUrl}#t=0.5`}
                          preload="metadata"
                          muted
                          playsInline
                          className="w-full h-full object-cover opacity-95 group-hover:scale-105 group-hover:opacity-100 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none"
                        />
                      ) : (
                        <LazyImage
                          src={undefined}
                          alt={`${vid.title} video thumbnail`}
                          fallbackType="event"
                          fallbackName={vid.eventName}
                          wrapperClassName="w-full h-full"
                          className="w-full h-full object-cover opacity-95 group-hover:scale-105 group-hover:opacity-100 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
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

                      <div className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/80 sm:bg-slate-950/65 sm:backdrop-blur-md text-white text-[11px] font-medium">
                        <Film className="w-3 h-3" aria-hidden="true" />
                        <span>{vid.eventName}</span>
                      </div>

                      <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/90 text-slate-900 font-mono-tabular text-[11px] font-semibold">
                        <Calendar className="w-3 h-3 text-blue-700" aria-hidden="true" />
                        <span>{vid.year}</span>
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-2">
                      <h3 className="font-display text-xl font-semibold text-slate-950 leading-snug group-hover:text-blue-900 transition-colors">
                        {vid.title}
                      </h3>
                      {vid.description && (
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">
                          {vid.description}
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

              {activeSource.kind === 'direct' ? (
                <button
                  type="button"
                  data-testid="download-video-hd-btn"
                  onClick={() =>
                    downloadMediaFile(activeSource.srcUrl, activeVideo.title, 'video')
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-blue-900 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download HD Video</span>
                </button>
              ) : (activeSource.kind === 'youtube' || activeSource.kind === 'vimeo') ? (
                <a
                  href={activeVideo.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="open-video-hd-link"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-blue-900 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open HD Video</span>
                </a>
              ) : null}
            </div>

            {activeVideo.description && (
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                {activeVideo.description}
              </p>
            )}
          </div>
        )}
      </GlassModal>
    </section>
  );
}
