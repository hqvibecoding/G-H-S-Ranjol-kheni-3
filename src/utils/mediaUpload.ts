export interface ResizeDimensions {
  width: number;
  height: number;
  resized: boolean;
}

export interface CompressionOptions {
  maxDimension?: number;
  quality?: number;
  skipBelowBytes?: number;
  maxInputBytes?: number;
}

export const DEFAULT_MAX_IMAGE_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB raw camera file
export const DEFAULT_MAX_VIDEO_INPUT_BYTES = 150 * 1024 * 1024; // 150 MB video file
export const DEFAULT_SKIP_COMPRESS_BYTES = 180 * 1024; // 180 KB already fast
export const DEFAULT_IMAGE_MAX_DIMENSION = 1600;
export const DEFAULT_IMAGE_QUALITY = 0.82;
export const UPLOAD_CONCURRENCY = 3;

export function computeTargetDimensions(
  width: number,
  height: number,
  maxDimension = DEFAULT_IMAGE_MAX_DIMENSION
): ResizeDimensions {
  if (width <= 0 || height <= 0 || maxDimension <= 0) {
    return { width: Math.max(1, width), height: Math.max(1, height), resized: false };
  }
  const largest = Math.max(width, height);
  if (largest <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height), resized: false };
  }
  const scale = maxDimension / largest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    resized: true,
  };
}

export function shouldCompressImage(
  file: { type: string; size: number },
  skipBelowBytes = DEFAULT_SKIP_COMPRESS_BYTES
): boolean {
  const mime = (file.type || '').toLowerCase();
  if (!mime.startsWith('image/')) return false;
  // Preserve animated GIFs and vector SVGs untouched
  if (mime === 'image/gif' || mime === 'image/svg+xml') return false;
  return file.size > skipBelowBytes;
}

export function replaceFileExtension(name: string, ext: 'webp' | 'jpg' | 'png'): string {
  const cleaned = (name || 'photo').trim();
  const base = cleaned.replace(/\.[^.]+$/, '') || 'photo';
  return `${base}.${ext}`;
}

export function validateImageFile(
  file: { type: string; size: number; name?: string },
  maxInputBytes = DEFAULT_MAX_IMAGE_INPUT_BYTES
): string | null {
  if (file.type && !file.type.toLowerCase().startsWith('image/')) {
    return 'Please select a valid image file (JPG, PNG, or WebP).';
  }
  if (file.size <= 0) {
    return 'Selected image file is empty.';
  }
  if (file.size > maxInputBytes) {
    const mb = Math.round(maxInputBytes / (1024 * 1024));
    return `Image is too large (${formatBytes(file.size)}). Please choose a photo under ${mb} MB.`;
  }
  return null;
}

export function validateVideoFile(
  file: { type: string; size: number; name?: string },
  maxInputBytes = DEFAULT_MAX_VIDEO_INPUT_BYTES
): string | null {
  if (file.type && !file.type.toLowerCase().startsWith('video/')) {
    return 'Please select a valid video file (MP4, WebM, or MOV).';
  }
  if (file.size <= 0) {
    return 'Selected video file is empty.';
  }
  if (file.size > maxInputBytes) {
    const mb = Math.round(maxInputBytes / (1024 * 1024));
    return `Video is too large (${formatBytes(file.size)}). Keep it under ${mb} MB or paste a YouTube link.`;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function shouldAbortRemainingUploads(errorMessage: string): boolean {
  const lower = (errorMessage || '').toLowerCase();
  return (
    lower.includes('connect google admin') ||
    lower.includes('permission denied') ||
    lower.includes('not enabled yet') ||
    lower.includes('quota exceeded') ||
    lower.includes('timed out')
  );
}

export async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>,
  shouldStop?: () => boolean
): Promise<void> {
  const limit = Math.max(1, Math.min(concurrency, items.length || 1));
  let cursor = 0;

  const runners = Array.from({ length: limit }, async () => {
    while (cursor < items.length) {
      if (shouldStop?.()) return;
      const idx = cursor;
      cursor += 1;
      await worker(items[idx], idx);
    }
  });

  await Promise.all(runners);
}

async function decodeImageSource(
  file: File
): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      } as ImageBitmapOptions);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode this image file.'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function compressImageForUpload(
  file: File,
  options: CompressionOptions = {}
): Promise<File> {
  const maxInputBytes = options.maxInputBytes ?? DEFAULT_MAX_IMAGE_INPUT_BYTES;
  const validationErr = validateImageFile(file, maxInputBytes);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const skipBelowBytes = options.skipBelowBytes ?? DEFAULT_SKIP_COMPRESS_BYTES;
  if (!shouldCompressImage(file, skipBelowBytes)) {
    return file;
  }

  if (typeof document === 'undefined') {
    return file;
  }

  const maxDimension = options.maxDimension ?? DEFAULT_IMAGE_MAX_DIMENSION;
  const quality = options.quality ?? DEFAULT_IMAGE_QUALITY;

  let decoded: Awaited<ReturnType<typeof decodeImageSource>> | null = null;
  let canvas: HTMLCanvasElement | null = null;
  try {
    decoded = await decodeImageSource(file);
    const target = computeTargetDimensions(decoded.width, decoded.height, maxDimension);

    canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    decoded.draw(ctx, target.width, target.height);

    // Prefer WebP for best size/speed; fall back to JPEG if browser lacks WebP encode
    let blob = await new Promise<Blob | null>((resolve) =>
      canvas!.toBlob(resolve, 'image/webp', quality)
    );
    let outExt: 'webp' | 'jpg' = 'webp';

    if (!blob || blob.type !== 'image/webp') {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas!.toBlob(resolve, 'image/jpeg', quality)
      );
      outExt = 'jpg';
    }

    // Free canvas backing memory immediately (important on low-RAM Android/iOS)
    canvas.width = 0;
    canvas.height = 0;
    canvas = null;

    if (!blob || blob.size === 0 || blob.size >= file.size) {
      return file;
    }

    return new File([blob], replaceFileExtension(file.name, outExt), {
      type: blob.type,
      lastModified: Date.now(),
    });
  } catch {
    // If decoding fails (e.g. uncommon mobile format), safely return original file
    return file;
  } finally {
    decoded?.cleanup();
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
