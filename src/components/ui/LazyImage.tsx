import React, { useState } from 'react';
import { Award, BookOpen, Calendar, GraduationCap, Image as ImageIcon } from 'lucide-react';
import { buildCloudinarySrcSet, optimizeCloudinaryUrl } from '../../utils/portalLogic';

// Avoid retrying known 404/broken image URLs during scrolling, filtering, or re-renders
const failedImageUrlCache = new Set<string>();

interface ThemePalette {
  bgFrom: string;
  bgTo: string;
  accent: string;
  ring: string;
  text: string;
}

const PORTRAIT_THEMES: Record<string, ThemePalette> = {
  'slate-lapis': {
    bgFrom: '#EFF4FF',
    bgTo: '#DBEAFE',
    accent: '#1E3A8A',
    ring: '#BFDBFE',
    text: '#1E3A8A',
  },
  'ivory-blue': {
    bgFrom: '#F8FAFC',
    bgTo: '#E0EAFF',
    accent: '#1D4ED8',
    ring: '#CBD5E1',
    text: '#0F172A',
  },
  'silver-navy': {
    bgFrom: '#F1F5F9',
    bgTo: '#E2E8F0',
    accent: '#1E293B',
    ring: '#CBD5E1',
    text: '#1E293B',
  },
  'mist-cobalt': {
    bgFrom: '#F0F7FF',
    bgTo: '#DCE8FA',
    accent: '#2563EB',
    ring: '#BFDBFE',
    text: '#1E3A8A',
  },
  'pearl-indigo': {
    bgFrom: '#F5F7FC',
    bgTo: '#E2E8F8',
    accent: '#3730A3',
    ring: '#C7D2FE',
    text: '#312E81',
  },
  'warm-slate': {
    bgFrom: '#F8FAFC',
    bgTo: '#E6ECF5',
    accent: '#334155',
    ring: '#CBD5E1',
    text: '#0F172A',
  },
  'ice-steel': {
    bgFrom: '#F2F6FA',
    bgTo: '#DDE7F3',
    accent: '#0F172A',
    ring: '#CBD5E1',
    text: '#0F172A',
  },
  'cloud-lapis': {
    bgFrom: '#EEF4FF',
    bgTo: '#E2E8F0',
    accent: '#1D4ED8',
    ring: '#BFDBFE',
    text: '#1E3A8A',
  },
  'silver-teal': {
    bgFrom: '#F1F7F9',
    bgTo: '#DCECEF',
    accent: '#0F766E',
    ring: '#BAE6FD',
    text: '#134E4A',
  },
  'frost-cobalt': {
    bgFrom: '#F4F7FB',
    bgTo: '#DCE7FA',
    accent: '#1E40AF',
    ring: '#BFDBFE',
    text: '#1E3A8A',
  },
  'alabaster-rose': {
    bgFrom: '#FAF8FA',
    bgTo: '#EDE9F2',
    accent: '#475569',
    ring: '#E2E8F0',
    text: '#1E293B',
  },
};

function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(Dr\.|Prof\.|Mr\.|Mrs\.|Ms\.)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function EditorialAvatarFallback({
  name,
  theme = 'slate-lapis',
  variant = 'faculty',
  className = '',
}: {
  name: string;
  theme?: string;
  variant?: 'faculty' | 'student';
  className?: string;
}) {
  const palette = PORTRAIT_THEMES[theme] || PORTRAIT_THEMES['slate-lapis'];
  const initials = getInitials(name);

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden select-none ${className}`}
      style={{
        background: `linear-gradient(145deg, ${palette.bgFrom} 0%, ${palette.bgTo} 100%)`,
      }}
      aria-label={name}
    >
      <svg
        viewBox="0 0 160 160"
        className="absolute inset-0 w-full h-full opacity-55"
        aria-hidden="true"
      >
        <circle
          cx="80"
          cy="80"
          r="66"
          fill="none"
          stroke={palette.ring}
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        <circle
          cx="80"
          cy="80"
          r="52"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          opacity="0.7"
        />
        <path
          d="M36 142 C44 114, 116 114, 124 142"
          fill={palette.accent}
          opacity="0.08"
        />
      </svg>
      <div className="relative z-10 flex flex-col items-center gap-1">
        <span
          className="font-display text-3xl sm:text-4xl font-semibold tracking-tight"
          style={{ color: palette.text }}
        >
          {initials}
        </span>
        <span
          className="text-[10px] font-medium tracking-widest uppercase opacity-65 flex items-center gap-1"
          style={{ color: palette.accent }}
        >
          {variant === 'faculty' ? (
            <BookOpen className="w-2.5 h-2.5" />
          ) : (
            <GraduationCap className="w-2.5 h-2.5" />
          )}
          {variant === 'faculty' ? 'Faculty' : 'Batch'}
        </span>
      </div>
    </div>
  );
}

export function EditorialCardFallback({
  title,
  kind = 'event',
  className = '',
}: {
  title: string;
  kind?: 'event' | 'sport' | 'campus';
  className?: string;
}) {
  const Icon = kind === 'sport' ? Award : kind === 'campus' ? GraduationCap : Calendar;
  return (
    <div
      className={`relative flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-50 via-blue-50/60 to-slate-100 text-slate-700 ${className}`}
    >
      <div className="w-11 h-11 rounded-2xl bg-white/80 border border-slate-200/80 flex items-center justify-center text-blue-700 mb-3 shadow-sm">
        <Icon className="w-5 h-5" />
      </div>
      <p className="font-display text-lg font-semibold text-slate-800 line-clamp-2 max-w-[16rem]">
        {title}
      </p>
    </div>
  );
}

interface LazyImageProps {
  src?: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  fallbackType?: 'faculty' | 'student' | 'event' | 'sport' | 'campus';
  fallbackName?: string;
  portraitTheme?: string;
  eager?: boolean;
  priority?: 'high' | 'auto' | 'low';
  imgWidth?: number;
  sizes?: string;
  loadingMinHeightClass?: string;
}

export function LazyImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  wrapperClassName = 'relative overflow-hidden',
  fallbackType = 'event',
  fallbackName = alt,
  portraitTheme = 'slate-lapis',
  eager = false,
  priority,
  imgWidth,
  sizes,
  loadingMinHeightClass = '',
}: LazyImageProps) {
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const isPortrait = fallbackType === 'faculty' || fallbackType === 'student';

  const defaultWidth = isPortrait ? 380 : fallbackType === 'campus' ? 1280 : 720;
  const transformOpts = {
    crop: isPortrait ? ('thumb' as const) : ('limit' as const),
    gravity: isPortrait ? ('face' as const) : undefined,
  };
  const rawSrc = (src ?? '').trim();
  const resolvedSrc = optimizeCloudinaryUrl(src, {
    width: imgWidth ?? defaultWidth,
    ...transformOpts,
  });

  const responsiveWidths = isPortrait
    ? [200, 360, 480]
    : fallbackType === 'campus'
      ? [640, 960, 1280]
      : [360, 640, 960];

  const resolvedSrcSet = buildCloudinarySrcSet(src, responsiveWidths, transformOpts);
  const resolvedSizes =
    sizes ??
    (isPortrait
      ? '(max-width: 640px) 160px, 240px'
      : fallbackType === 'campus'
        ? '100vw'
        : '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 420px');

  const canFallbackToRaw = Boolean(rawSrc && resolvedSrc && rawSrc !== resolvedSrc);
  const [useRawFallback, setUseRawFallback] = useState(false);
  const activeSrc = useRawFallback ? rawSrc : resolvedSrc;
  const activeSrcSet = useRawFallback ? undefined : resolvedSrcSet;

  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(() =>
    Boolean(rawSrc && failedImageUrlCache.has(rawSrc))
  );

  React.useLayoutEffect(() => {
    const alreadyFailed = Boolean(rawSrc && failedImageUrlCache.has(rawSrc));
    setUseRawFallback(false);
    setErrored(alreadyFailed);
    if (alreadyFailed) {
      setLoaded(false);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [rawSrc, resolvedSrc]);

  const hasValidSrc = Boolean(activeSrc && activeSrc.length > 0);

  if (!hasValidSrc || errored) {
    if (isPortrait) {
      return (
        <div className={wrapperClassName}>
          <EditorialAvatarFallback
            name={fallbackName}
            theme={portraitTheme}
            variant={fallbackType}
            className="w-full h-full"
          />
        </div>
      );
    }
    return (
      <div className={wrapperClassName}>
        <EditorialCardFallback
          title={fallbackName}
          kind={fallbackType}
          className="w-full h-full"
        />
      </div>
    );
  }

  const resolvedPriority = priority ?? (eager ? 'auto' : 'low');
  const skipFadeDelay = eager && resolvedPriority === 'high';

  return (
    <div
      className={`relative img-perf-contain ${wrapperClassName} ${
        !loaded && !skipFadeDelay && loadingMinHeightClass ? loadingMinHeightClass : ''
      }`}
    >
      {!loaded && !skipFadeDelay && (
        <div
          className="absolute inset-0 skeleton-shimmer flex items-center justify-center"
          aria-hidden="true"
        >
          <ImageIcon className="w-5 h-5 text-slate-300" />
        </div>
      )}
      <img
        ref={imgRef}
        src={activeSrc}
        srcSet={activeSrcSet}
        sizes={activeSrcSet ? resolvedSizes : undefined}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding={skipFadeDelay ? 'sync' : 'async'}
        fetchPriority={resolvedPriority}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (!useRawFallback && canFallbackToRaw) {
            setUseRawFallback(true);
            return;
          }
          if (rawSrc) failedImageUrlCache.add(rawSrc);
          setErrored(true);
        }}
        className={
          skipFadeDelay
            ? className
            : `${className} transition-opacity duration-150 ${loaded ? 'opacity-100' : 'opacity-0'}`
        }
      />
    </div>
  );
}
