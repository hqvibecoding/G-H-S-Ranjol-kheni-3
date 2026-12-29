import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  Maximize2,
  X,
} from 'lucide-react';
import type { CollegeEvent, EventCategory } from '../../types/portal';
import { downloadMediaFile } from '../../utils/downloadMedia';
import {
  DEFAULT_EVENT_CATEGORIES,
  filterEventsByCategory,
  getNextLightboxIndex,
  getPrevLightboxIndex,
} from '../../utils/portalLogic';
import { GlassModal } from '../ui/GlassModal';
import { LazyImage } from '../ui/LazyImage';
import { EventGallerySkeleton } from '../ui/Skeletons';

interface EventsSectionProps {
  events: CollegeEvent[];
  categories: EventCategory[];
  loading: boolean;
}

// Radial fan slots forming an airy crescent photo spread proportioned cleanly for 3-column desktop & mobile
const FAN_SLOTS = [
  { className: '-rotate-2 translate-y-2 z-30' },
  { className: '-rotate-[24deg] -translate-x-9 sm:-translate-x-20 lg:-translate-x-16 -translate-y-2 z-10' },
  { className: '-rotate-[12deg] -translate-x-4 sm:-translate-x-10 lg:-translate-x-8 -translate-y-4 z-[15]' },
  { className: 'rotate-[12deg] translate-x-4 sm:translate-x-10 lg:translate-x-8 -translate-y-4 z-20' },
  { className: 'rotate-[23deg] translate-x-9 sm:translate-x-20 lg:translate-x-16 -translate-y-2 z-[12]' },
  { className: 'rotate-[30deg] translate-x-11 sm:translate-x-24 lg:translate-x-[4.75rem] translate-y-1 z-[8]' },
];

const MAX_EVENT_SECTIONS = 3;

export function EventsSection({ events, categories, loading }: EventsSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeEvent, setActiveEvent] = useState<CollegeEvent | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    images: string[];
    title: string;
    index: number;
  } | null>(null);

  const categoryNames = useMemo(() => {
    const names = new Set<string>(DEFAULT_EVENT_CATEGORIES);
    categories.forEach((c) => names.add(c.name));
    events.forEach((e) => names.add(e.category));
    return ['All', ...Array.from(names)];
  }, [categories, events]);

  const filteredEvents = useMemo(
    () => filterEventsByCategory(events, selectedCategory),
    [events, selectedCategory]
  );

  // Strictly show 3 curated memory gallery sections in the overview
  const displayedEvents = useMemo(
    () => filteredEvents.slice(0, MAX_EVENT_SECTIONS),
    [filteredEvents]
  );

  // Lightbox keyboard navigation
  useEffect(() => {
    if (!lightboxState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setLightboxState(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxState((prev) =>
          prev
            ? {
                ...prev,
                index: getNextLightboxIndex(prev.index, prev.images.length),
              }
            : null
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxState((prev) =>
          prev
            ? {
                ...prev,
                index: getPrevLightboxIndex(prev.index, prev.images.length),
              }
            : null
        );
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [lightboxState]);

  const getEventPhotos = (event: CollegeEvent): string[] => {
    if (event.galleryImages.length > 0) return event.galleryImages;
    if (event.coverImageUrl) return [event.coverImageUrl];
    return [];
  };

  const openLightboxForEvent = (event: CollegeEvent, startIndex = 0) => {
    const imgs = getEventPhotos(event);
    if (imgs.length === 0) return;
    setLightboxState({
      images: imgs,
      title: event.title,
      index: Math.min(startIndex, imgs.length - 1),
    });
  };

  return (
    <section id="events" className="py-14 sm:py-20 scroll-mt-16 overflow-x-clip section-perf-contain">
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
              Campus Chronicles & Celebrations
            </p>
            <h2 className="font-display section-headline-single font-semibold text-slate-950">
              School Events &amp; Gallery
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Tap any photograph to open it full screen and download in HD quality, or select See All to browse the full event album.
            </p>
          </div>

          <div className="flex justify-center w-full">
            <div className="glass-cut-bar-shell">
              <div className="glass-cut-bar p-1 max-w-full">
                <div
                  className="glass-cut-scroll-mask flex flex-nowrap items-center gap-0.5 px-1.5 sm:px-0 w-fit max-w-full overflow-x-auto hide-scrollbar"
                  role="tablist"
                  aria-label="Filter events by category"
                  data-testid="events-filter-bar"
                >
                  {categoryNames.map((cat) => {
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
                            layoutId="events-active-cut-tab"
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
          <EventGallerySkeleton />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedCategory}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              {displayedEvents.length === 0 ? (
                <div className="py-12 text-center text-slate-600">
                  No events recorded under “{selectedCategory}” yet.
                </div>
              ) : (
                <div
                  className={`grid gap-x-10 xl:gap-x-12 gap-y-14 ${
                    displayedEvents.length === 1
                      ? 'grid-cols-1 max-w-md mx-auto'
                      : displayedEvents.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2 max-w-4xl mx-auto'
                        : 'grid-cols-1 lg:grid-cols-3'
                  }`}
                  data-testid="events-gallery-grid"
                >
                  {displayedEvents.map((ev, idx) => {
                    const photos = getEventPhotos(ev);
                    const fanPhotos = photos.slice(0, FAN_SLOTS.length);

                    return (
                      <article
                        key={ev.id}
                        data-testid={`event-section-${idx}`}
                        className="bg-transparent flex flex-col"
                      >
                        {/* Top Left Corner: See All Button + Quiet Category Label */}
                        <div className="flex items-center justify-between gap-3 mb-2 px-1">
                          <button
                            type="button"
                            onClick={() => setActiveEvent(ev)}
                            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-900 border-b-[1.5px] border-slate-900 pb-0.5 hover:text-blue-800 hover:border-blue-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          >
                            <LayoutGrid className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                            <span>See All</span>
                            <span className="font-mono-tabular text-slate-500 font-normal">
                              ({photos.length})
                            </span>
                          </button>

                          <span className="text-xs font-mono-tabular text-slate-500 inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                            {ev.eventDate}
                          </span>
                        </div>

                        {/* Elevated Enlarged Fanned Polaroid Photo Flow with Visible Grounded Contact Shadow */}
                        <div className="relative h-[18.5rem] sm:h-[20.5rem] lg:h-[22rem] w-full flex items-end justify-center pt-4 pb-10 overflow-visible">
                          {/* Soft Elliptical Floor Shadow underneath the floating fan */}
                          <div
                            aria-hidden="true"
                            className="floating-ground-shadow absolute bottom-1.5 w-60 h-4 sm:w-72 sm:h-5 rounded-full pointer-events-none"
                          />

                          {fanPhotos.map((imgUrl, photoIdx) => {
                            const slot = FAN_SLOTS[photoIdx] ?? FAN_SLOTS[0];
                            return (
                              <button
                                key={`${ev.id}-fan-${photoIdx}`}
                                type="button"
                                onClick={() => openLightboxForEvent(ev, photoIdx)}
                                aria-label={`Open photo ${photoIdx + 1} from ${ev.title}`}
                                className={`group absolute bottom-10 origin-bottom w-36 h-48 sm:w-44 sm:h-56 lg:w-36 lg:h-48 xl:w-40 xl:h-52 bg-white p-2 pb-4 rounded-[6px] border border-slate-200/80 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_22px_38px_-10px_rgba(15,23,42,0.28),0_8px_16px_-4px_rgba(15,23,42,0.14)] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:z-40 hover:-translate-y-5 hover:scale-[1.06] hover:shadow-[0_30px_50px_-10px_rgba(15,23,42,0.32)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${slot.className}`}
                              >
                                <LazyImage
                                  src={imgUrl}
                                  alt={`${ev.title} print ${photoIdx + 1}`}
                                  imgWidth={520}
                                  fallbackType="event"
                                  fallbackName={ev.title}
                                  wrapperClassName="w-full h-full overflow-hidden rounded-[3px] bg-slate-100"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>

                        {/* Clean Minimal Event Title Underneath */}
                        <div className="text-center space-y-1.5 pt-2 px-1">
                          <p className="text-xs font-medium text-blue-800">{ev.category}</p>
                          <h3 className="font-display text-xl sm:text-2xl font-semibold text-slate-950 leading-snug">
                            <button
                              type="button"
                              onClick={() => setActiveEvent(ev)}
                              className="hover:text-blue-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                            >
                              {ev.title}
                            </button>
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-sm mx-auto line-clamp-2">
                            {ev.description}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* Structured Gallery Grid Modal (Opened by Left-Corner "See All") */}
      <GlassModal
        open={Boolean(activeEvent)}
        onClose={() => setActiveEvent(null)}
        title={activeEvent?.title ?? 'Event Photo Structure'}
        maxWidthClass="max-w-5xl"
      >
        {activeEvent && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="font-medium text-blue-800">{activeEvent.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{activeEvent.eventDate}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {getEventPhotos(activeEvent).length} Photographs
                </span>
              </div>

              {getEventPhotos(activeEvent).length > 0 && (
                <button
                  type="button"
                  onClick={() => openLightboxForEvent(activeEvent, 0)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-blue-900 transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Slideshow View
                </button>
              )}
            </div>

            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              {activeEvent.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {getEventPhotos(activeEvent).map((imgUrl, idx) => (
                <button
                  key={`${activeEvent.id}-grid-${idx}`}
                  type="button"
                  onClick={() => openLightboxForEvent(activeEvent, idx)}
                  aria-label={`Inspect photo ${idx + 1} from ${activeEvent.title}`}
                  className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <LazyImage
                    src={imgUrl}
                    alt={`${activeEvent.title} photograph ${idx + 1}`}
                    fallbackType="event"
                    fallbackName={activeEvent.title}
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </GlassModal>

      {/* Full-Screen Single Photo Lightbox */}
      <AnimatePresence>
        {lightboxState && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={`${lightboxState.title} Photo Viewer`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightboxState(null)}
              className="fixed inset-0 bg-slate-950/85 backdrop-blur-md"
            />

            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 w-full max-w-5xl flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-4 text-white">
                <div className="min-w-0">
                  <h3 className="font-display text-xl sm:text-2xl font-semibold truncate">
                    {lightboxState.title}
                  </h3>
                  <p className="text-xs text-slate-300 font-mono-tabular">
                    Image {lightboxState.index + 1} of {lightboxState.images.length}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="download-event-hd-btn"
                    onClick={() =>
                      downloadMediaFile(
                        lightboxState.images[lightboxState.index],
                        `${lightboxState.title}_${lightboxState.index + 1}`,
                        'image'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white/95 hover:bg-white text-slate-950 text-xs font-semibold shadow-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                    <span className="hidden sm:inline">Download HD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxState(null)}
                    aria-label="Close photo viewer"
                    className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-slate-900 border border-white/15 flex items-center justify-center">
                <img
                  src={lightboxState.images[lightboxState.index]}
                  alt={`${lightboxState.title} view ${lightboxState.index + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />

                {lightboxState.images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxState((prev) =>
                          prev
                            ? {
                                ...prev,
                                index: getPrevLightboxIndex(
                                  prev.index,
                                  prev.images.length
                                ),
                              }
                            : null
                        )
                      }
                      aria-label="Previous photograph"
                      className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 text-slate-900 hover:bg-white flex items-center justify-center shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setLightboxState((prev) =>
                          prev
                            ? {
                                ...prev,
                                index: getNextLightboxIndex(
                                  prev.index,
                                  prev.images.length
                                ),
                              }
                            : null
                        )
                      }
                      aria-label="Next photograph"
                      className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 text-slate-900 hover:bg-white flex items-center justify-center shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
