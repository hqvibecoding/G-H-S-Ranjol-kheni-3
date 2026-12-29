import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { uploadPortalImage } from '../../services/portalService';
import {
  UPLOAD_CONCURRENCY,
  runWithConcurrency,
  shouldAbortRemainingUploads,
} from '../../utils/mediaUpload';
import { LazyImage } from '../ui/LazyImage';

interface AdminMultiImageFieldProps {
  label: string;
  helperText?: string;
  values: string[];
  onChange: (urls: string[]) => void;
  maxImages: number;
  recommendedLabel?: string;
  cloudName?: string;
  uploadPreset?: string;
  fallbackType?: 'faculty' | 'student' | 'event' | 'sport' | 'campus';
  onRequestRemove?: (index: number, url: string) => void;
  onDiscardUnsavedUrl?: (url: string) => void;
  onErrorToast?: (msg: string) => void;
  onSuccessToast?: (msg: string) => void;
}

export function AdminMultiImageField({
  label,
  helperText,
  values,
  onChange,
  maxImages,
  recommendedLabel,
  cloudName,
  uploadPreset,
  fallbackType = 'event',
  onRequestRemove,
  onDiscardUnsavedUrl,
  onErrorToast,
  onSuccessToast,
}: AdminMultiImageFieldProps) {
  const [uploadingCount, setUploadingCount] = useState(0);
  const [totalBatch, setTotalBatch] = useState(0);
  const [completedBatch, setCompletedBatch] = useState(0);
  const [overallProgress, setOverallProgress] = useState(0);

  const valuesRef = useRef<string[]>(values);
  useEffect(() => {
    valuesRef.current = values;
  }, [values]);

  const cancelFnsRef = useRef<Set<() => void>>(new Set());
  const abortBatchRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortBatchRef.current = true;
      cancelFnsRef.current.forEach((cancel) => cancel());
      cancelFnsRef.current.clear();
    };
  }, []);

  const remaining = Math.max(0, maxImages - values.length);

  const handleCancelBatch = () => {
    abortBatchRef.current = true;
    cancelFnsRef.current.forEach((cancel) => cancel());
    cancelFnsRef.current.clear();
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (fileList.length === 0) return;

    const toUpload = fileList.slice(0, remaining);
    if (toUpload.length === 0) {
      onErrorToast?.(`Maximum of ${maxImages} photos already added.`);
      return;
    }

    abortBatchRef.current = false;
    cancelFnsRef.current.clear();
    const perFileProgress = new Array<number>(toUpload.length).fill(0);
    const updateOverall = () => {
      if (!mountedRef.current) return;
      const sum = perFileProgress.reduce((a, b) => a + b, 0);
      setOverallProgress(Math.round(sum / toUpload.length));
    };

    setTotalBatch(toUpload.length);
    setCompletedBatch(0);
    setOverallProgress(2);
    setUploadingCount(toUpload.length);

    let uploadedCount = 0;
    let firstFatalError: string | null = null;

    await runWithConcurrency(
      toUpload,
      UPLOAD_CONCURRENCY,
      async (file, idx) => {
        let localCancel: (() => void) | null = null;
        try {
          const secureUrl = await uploadPortalImage(file, cloudName, uploadPreset, {
            maxDimension: 1600,
            onProgress: (pct) => {
              perFileProgress[idx] = pct;
              updateOverall();
            },
            onRegisterCancel: (fn) => {
              localCancel = fn;
              cancelFnsRef.current.add(fn);
            },
          });
          perFileProgress[idx] = 100;
          uploadedCount += 1;
          if (mountedRef.current) {
            setCompletedBatch((c) => c + 1);
            updateOverall();
            const next = [...valuesRef.current, secureUrl].slice(0, maxImages);
            valuesRef.current = next;
            onChange(next);
          }
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : `Upload failed for ${file.name}.`;
          if (msg.toLowerCase().includes('canceled')) {
            abortBatchRef.current = true;
          } else if (shouldAbortRemainingUploads(msg)) {
            if (!firstFatalError) {
              firstFatalError = msg;
              abortBatchRef.current = true;
              cancelFnsRef.current.forEach((cancel) => cancel());
            }
          } else if (mountedRef.current) {
            onErrorToast?.(msg);
          }
        } finally {
          if (localCancel) cancelFnsRef.current.delete(localCancel);
          if (mountedRef.current) {
            setUploadingCount((c) => Math.max(0, c - 1));
          }
        }
      },
      () => abortBatchRef.current
    );

    cancelFnsRef.current.clear();
    if (!mountedRef.current) return;

    setTotalBatch(0);
    setCompletedBatch(0);
    setOverallProgress(0);
    setUploadingCount(0);

    if (firstFatalError) {
      onErrorToast?.(firstFatalError);
    } else if (uploadedCount > 0) {
      onSuccessToast?.(
        `Uploaded ${uploadedCount} optimized photo${uploadedCount > 1 ? 's' : ''} smoothly.`
      );
    }
  };

  const handleRemove = (index: number) => {
    const targetUrl = values[index];
    if (onRequestRemove && targetUrl) {
      onRequestRemove(index, targetUrl);
      return;
    }
    onChange(values.filter((_, idx) => idx !== index));
    if (targetUrl) {
      onDiscardUnsavedUrl?.(targetUrl);
    }
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= values.length) return;
    const next = [...values];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-xs font-semibold text-slate-800">{label}</label>
          {helperText && (
            <p className="text-[11px] text-slate-500 mt-0.5">{helperText}</p>
          )}
        </div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-mono-tabular font-semibold text-slate-700">
          {values.length}/{maxImages}
          {recommendedLabel ? ` · ${recommendedLabel}` : ''}
        </span>
      </div>

      {/* Single Direct Multi-Photo Upload Section */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <label
          className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl border border-dashed border-blue-300 bg-blue-50/90 hover:bg-blue-100/90 active:scale-[0.99] text-xs sm:text-sm font-semibold text-blue-900 cursor-pointer transition-all ${
            remaining <= 0 || uploadingCount > 0 ? 'opacity-60 pointer-events-none' : ''
          }`}
        >
          {uploadingCount > 0 ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            {uploadingCount > 0
              ? `Uploading ${overallProgress}% (${completedBatch}/${totalBatch})`
              : remaining <= 0
              ? `Maximum ${maxImages} photos uploaded`
              : 'Upload Photos from Phone or Computer'}
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesSelected}
            disabled={remaining <= 0 || uploadingCount > 0}
            aria-label={label}
            className="sr-only"
          />
        </label>

        {uploadingCount > 0 && (
          <button
            type="button"
            onClick={handleCancelBatch}
            className="inline-flex items-center justify-center gap-1 min-h-[48px] px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            Cancel
          </button>
        )}
      </div>

      {uploadingCount > 0 && (
        <div className="space-y-1">
          <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-all duration-150"
              style={{ width: `${Math.max(4, overallProgress)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Compressing to fast HD WebP &amp; uploading up to 3 photos at a time ({completedBatch}/{totalBatch} done)
          </p>
        </div>
      )}

      {/* Uploaded Thumbnail Grid */}
      {values.length > 0 ? (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
            Uploaded Photos ({values.length})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {values.map((imgUrl, idx) => (
              <div
                key={`${imgUrl}-${idx}`}
                className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-xs flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-slate-100">
                  <LazyImage
                    src={imgUrl}
                    alt={`Uploaded photo ${idx + 1}`}
                    fallbackType={fallbackType}
                    fallbackName={`Photo ${idx + 1}`}
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-slate-900/80 text-white font-mono-tabular text-[10px] font-semibold">
                    #{idx + 1}
                  </span>
                </div>
                <div className="p-2 flex items-center justify-between gap-1.5 bg-white border-t border-slate-100">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      aria-label={`Move photo ${idx + 1} left`}
                      className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === values.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      aria-label={`Move photo ${idx + 1} right`}
                      className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    aria-label={`Delete photo ${idx + 1}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded-lg bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500 text-center py-4 rounded-xl border border-dashed border-slate-300 bg-white/60">
          No photos uploaded yet. Tap the upload button above to select photos.
        </p>
      )}
    </div>
  );
}
