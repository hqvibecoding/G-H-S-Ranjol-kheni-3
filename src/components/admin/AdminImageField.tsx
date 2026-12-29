import React, { useEffect, useRef, useState } from 'react';
import { Crop, Loader2, Upload, X } from 'lucide-react';
import { uploadPortalImage } from '../../services/portalService';
import { LazyImage } from '../ui/LazyImage';

interface AdminImageFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  cloudName?: string;
  uploadPreset?: string;
  fallbackType?: 'faculty' | 'student' | 'event' | 'sport' | 'campus';
  previewName?: string;
  onErrorToast?: (msg: string) => void;
  onAdjustPhoto?: () => void;
  onFileSelectedForCrop?: (file: File) => void;
  onDiscardUnsavedUrl?: (url: string) => void;
}

export function AdminImageField({
  label,
  value,
  onChange,
  cloudName,
  uploadPreset,
  fallbackType = 'event',
  previewName = 'Preview',
  onErrorToast,
  onAdjustPhoto,
  onFileSelectedForCrop,
  onDiscardUnsavedUrl,
}: AdminImageFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const cancelRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelRef.current?.();
      cancelRef.current = null;
    };
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (onFileSelectedForCrop) {
      onFileSelectedForCrop(file);
      return;
    }

    try {
      setUploading(true);
      setProgress(2);
      const url = await uploadPortalImage(file, cloudName, uploadPreset, {
        maxDimension: fallbackType === 'faculty' || fallbackType === 'student' ? 960 : 1600,
        onProgress: (pct) => {
          if (mountedRef.current) setProgress(pct);
        },
        onRegisterCancel: (fn) => {
          cancelRef.current = fn;
        },
      });
      if (mountedRef.current) {
        const prevValue = value;
        onChange(url);
        if (prevValue && prevValue !== url) {
          onDiscardUnsavedUrl?.(prevValue);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Image upload failed.';
      if (mountedRef.current && !msg.toLowerCase().includes('canceled')) {
        onErrorToast?.(msg);
      }
    } finally {
      cancelRef.current = null;
      if (mountedRef.current) {
        setUploading(false);
        setProgress(0);
      }
    }
  };

  return (
    <div className="space-y-2.5">
      <label className="block text-xs font-semibold text-slate-800">{label}</label>
      <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3.5 items-center sm:items-start">
        <div
          className={`w-20 h-20 overflow-hidden border border-slate-200 bg-white shadow-xs shrink-0 ${
            fallbackType === 'faculty' ? 'rounded-full ring-2 ring-blue-100' : 'rounded-xl'
          }`}
        >
          <LazyImage
            src={value}
            alt={previewName}
            fallbackType={fallbackType}
            fallbackName={previewName}
            wrapperClassName="w-full h-full"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <label
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 active:scale-[0.98] text-xs sm:text-sm font-semibold text-blue-900 cursor-pointer transition-all ${
                uploading ? 'opacity-70 pointer-events-none' : ''
              }`}
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin text-blue-700" aria-hidden="true" />
              ) : (
                <Upload className="w-4 h-4 text-blue-700" aria-hidden="true" />
              )}
              <span>
                {uploading
                  ? `Uploading ${progress}%`
                  : value
                  ? 'Replace Photo'
                  : 'Upload Photo'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                disabled={uploading}
                aria-label={label}
                className="sr-only"
              />
            </label>

            {uploading && (
              <button
                type="button"
                onClick={() => cancelRef.current?.()}
                className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Cancel
              </button>
            )}

            {onAdjustPhoto && !uploading && (
              <button
                type="button"
                onClick={onAdjustPhoto}
                data-testid="adjust-portrait-btn"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
              >
                <Crop className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                <span>Adjust &amp; Crop</span>
              </button>
            )}

            {value && !uploading && (
              <button
                type="button"
                onClick={() => {
                  const prevValue = value;
                  onChange('');
                  onDiscardUnsavedUrl?.(prevValue);
                }}
                className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Remove Photo
              </button>
            )}
          </div>

          {uploading ? (
            <div className="w-full space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-blue-700 transition-all duration-150"
                  style={{ width: `${Math.max(4, progress)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Auto-optimizing to crisp HD WebP for fast loading ({progress}%)
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {value
                ? 'Photo uploaded and ready. Tap Replace Photo to change or Remove Photo to clear.'
                : 'Select a clear JPG, PNG, or WebP photo directly from your phone or computer.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
