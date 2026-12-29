import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Loader2,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { GlassModal } from '../ui/GlassModal';

interface PortraitCropModalProps {
  open: boolean;
  imageSrc: string | null;
  fileName?: string;
  onClose: () => void;
  onApplyBlob: (blob: Blob, filename: string) => Promise<void>;
}

const PREVIEW_SIZE = 280;
const OUTPUT_SIZE = 640;

export function PortraitCropModal({
  open,
  imageSrc,
  fileName = 'staff_portrait.jpg',
  onClose,
  onApplyBlob,
}: PortraitCropModalProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [applying, setApplying] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!open || !imageSrc) return;
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setNaturalSize(null);
    setLoadError(null);
  }, [open, imageSrc]);

  const computeBaseScale = useCallback(() => {
    if (!naturalSize) return 1;
    const isTurned = rotation % 180 !== 0;
    const w = isTurned ? naturalSize.h : naturalSize.w;
    const h = isTurned ? naturalSize.w : naturalSize.h;
    return Math.max(PREVIEW_SIZE / w, PREVIEW_SIZE / h);
  }, [naturalSize, rotation]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset({
      x: Math.max(-220, Math.min(220, dragRef.current.origX + dx)),
      y: Math.max(-220, Math.min(220, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleApply = async () => {
    if (!imgRef.current || !naturalSize) return;
    setApplying(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

      const ratio = OUTPUT_SIZE / PREVIEW_SIZE;
      const baseScale = computeBaseScale();
      const totalScale = baseScale * zoom * ratio;

      ctx.save();
      ctx.translate(OUTPUT_SIZE / 2 + offset.x * ratio, OUTPUT_SIZE / 2 + offset.y * ratio);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(totalScale, totalScale);
      ctx.drawImage(
        imgRef.current,
        -naturalSize.w / 2,
        -naturalSize.h / 2,
        naturalSize.w,
        naturalSize.h
      );
      ctx.restore();

      let blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', 0.88)
      );
      let ext: 'webp' | 'jpg' = 'webp';
      if (!blob || blob.type !== 'image/webp') {
        blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', 0.88)
        );
        ext = 'jpg';
      }
      canvas.width = 0;
      canvas.height = 0;
      if (!blob) throw new Error('Unable to export cropped photo. Try uploading a local file.');

      const outName = fileName.replace(/\.[^.]+$/, '') + `_cropped.${ext}`;
      await onApplyBlob(blob, outName);
      onClose();
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Could not crop this remote photo due to security restrictions. Upload a local file from your device.'
      );
    } finally {
      setApplying(false);
    }
  };

  const baseScale = computeBaseScale();

  return (
    <GlassModal
      open={open && Boolean(imageSrc)}
      onClose={onClose}
      title="Adjust & Crop Staff Portrait"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-5">
        <p className="text-xs text-slate-600 text-center">
          Drag the photo to center the face inside the circle, zoom in or rotate, then tap Apply &amp; Upload.
        </p>

        {/* Interactive Circular Portrait Crop Area */}
        <div className="flex justify-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: PREVIEW_SIZE, height: PREVIEW_SIZE }}
            className="relative rounded-full overflow-hidden bg-slate-100 border-4 border-white shadow-[0_18px_36px_-12px_rgba(15,23,42,0.28)] ring-2 ring-blue-200 cursor-grab active:cursor-grabbing select-none touch-none"
            data-testid="portrait-crop-stage"
          >
            {imageSrc && (
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Portrait crop preview"
                crossOrigin="anonymous"
                draggable={false}
                onLoad={(e) => {
                  const target = e.currentTarget;
                  setNaturalSize({ w: target.naturalWidth, h: target.naturalHeight });
                  setLoadError(null);
                }}
                onError={() =>
                  setLoadError(
                    'Unable to load this image for cropping. Select an image file from your device.'
                  )
                }
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  maxWidth: 'none',
                  maxHeight: 'none',
                  width: naturalSize ? naturalSize.w : 'auto',
                  height: naturalSize ? naturalSize.h : 'auto',
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${baseScale * zoom})`,
                  transformOrigin: 'center center',
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* Subtle Center Framing Crosshair */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border border-white/50 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)]"
            />
          </div>
        </div>

        {loadError && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
            {loadError}
          </div>
        )}

        {/* Zoom & Rotate Controls */}
        <div className="space-y-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 hover:text-blue-800 flex items-center justify-center shrink-0"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label="Zoom level"
              className="flex-1 accent-blue-700"
            />
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 hover:text-blue-800 flex items-center justify-center shrink-0"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <span className="font-mono-tabular text-xs text-slate-600 w-10 text-right">
              {zoom.toFixed(1)}x
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:text-blue-800"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Rotate 90°
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setRotation(0);
                setOffset({ x: 0, y: 0 });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={applying || !naturalSize}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 disabled:opacity-50"
          >
            {applying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            {applying ? 'Uploading...' : 'Apply & Upload'}
          </button>
        </div>
      </div>
    </GlassModal>
  );
}
