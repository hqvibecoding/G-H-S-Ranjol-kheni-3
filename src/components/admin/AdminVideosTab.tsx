import React, { useRef, useState } from 'react';
import { Edit3, Film, Loader2, Save, Trash2, Upload, X } from 'lucide-react';
import type { CollegeVideo } from '../../types/portal';
import { uploadPortalVideo } from '../../services/portalService';
import { formatBytes } from '../../utils/mediaUpload';
import {
  deriveCloudinaryVideoThumbnail,
  getManagedCloudinaryAssetKey,
  parseVideoSource,
  resolveVideoThumbnailUrl,
  sortVideos,
  validateVideoInput,
} from '../../utils/portalLogic';
import { LazyImage } from '../ui/LazyImage';

interface AdminVideosTabProps {
  videos: CollegeVideo[];
  cloudName?: string;
  uploadPreset?: string;
  onSave: (item: CollegeVideo, isNew: boolean) => Promise<void>;
  onDelete: (id: string) => void;
  onDiscardUnsavedUrl?: (url: string) => void;
  onErrorToast: (msg: string) => void;
  onSuccessToast: (msg: string) => void;
}

function makeBlankVideo(order: number): CollegeVideo {
  return {
    id: `vid_${Date.now().toString(36)}`,
    title: '',
    eventName: '',
    videoUrl: '',
    thumbnailUrl: '',
    description: '',
    year: String(new Date().getFullYear()),
    displayOrder: order,
    isSample: false,
  };
}

export function AdminVideosTab({
  videos,
  cloudName,
  uploadPreset,
  onSave,
  onDelete,
  onDiscardUnsavedUrl,
  onErrorToast,
  onSuccessToast,
}: AdminVideosTabProps) {
  const ordered = sortVideos(videos);
  const [editing, setEditing] = useState<CollegeVideo>(() => makeBlankVideo(ordered.length + 1));
  const [isNew, setIsNew] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoFileLabel, setVideoFileLabel] = useState('');
  const cancelVideoRef = useRef<(() => void) | null>(null);

  const resetForm = () => {
    setIsNew(true);
    setEditing(makeBlankVideo(ordered.length + 1));
  };

  const handleUploadVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingVideo(true);
    setVideoProgress(2);
    setVideoFileLabel(`${file.name} (${formatBytes(file.size)})`);
    try {
      const url = await uploadPortalVideo(file, cloudName, uploadPreset, {
        onProgress: (pct) => setVideoProgress(pct),
        onRegisterCancel: (fn) => {
          cancelVideoRef.current = fn;
        },
      });
      const previousVideoUrl = editing.videoUrl;
      const previousThumbUrl = editing.thumbnailUrl;
      const autoThumb = deriveCloudinaryVideoThumbnail(url) ?? '';
      setEditing((prev) => ({
        ...prev,
        videoUrl: url,
        thumbnailUrl: autoThumb,
      }));
      if (previousVideoUrl && previousVideoUrl !== url) {
        onDiscardUnsavedUrl?.(previousVideoUrl);
      }
      const prevVideoKey = getManagedCloudinaryAssetKey(previousVideoUrl);
      const prevThumbKey = getManagedCloudinaryAssetKey(previousThumbUrl);
      const sameAssetAsPrevVideo = Boolean(prevVideoKey && prevThumbKey === prevVideoKey);
      if (previousThumbUrl && previousThumbUrl !== autoThumb && !sameAssetAsPrevVideo) {
        onDiscardUnsavedUrl?.(previousThumbUrl);
      }
      onSuccessToast('Video uploaded! Thumbnail captured automatically from the video.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video upload failed.';
      if (!msg.toLowerCase().includes('canceled')) {
        onErrorToast(msg);
      }
    } finally {
      cancelVideoRef.current = null;
      setUploadingVideo(false);
      setVideoProgress(0);
      setVideoFileLabel('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = editing.videoUrl.trim();
    if (!cleanUrl) {
      onErrorToast('Please select and upload a video from your gallery first.');
      return;
    }
    const autoThumb =
      deriveCloudinaryVideoThumbnail(cleanUrl) ?? (editing.thumbnailUrl ?? '').trim();
    const candidate: CollegeVideo = {
      ...editing,
      title: editing.title.trim(),
      eventName: editing.eventName.trim(),
      videoUrl: cleanUrl,
      thumbnailUrl: autoThumb,
      description: (editing.description ?? '').trim(),
      year: editing.year.trim(),
      isSample: false,
    };
    const error = validateVideoInput(candidate);
    if (error) {
      onErrorToast(error);
      return;
    }
    setSaving(true);
    try {
      await onSave(candidate, isNew);
      resetForm();
    } catch (err) {
      onErrorToast(err instanceof Error ? err.message : 'Failed to save event video.');
    } finally {
      setSaving(false);
    }
  };

  const editingParsed = parseVideoSource(editing.videoUrl);
  const editingPreviewPoster = resolveVideoThumbnailUrl(editing);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950">
          Step 4 · Event Videos
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Upload a school event video directly from your phone or computer gallery. Its thumbnail photo is taken automatically from the video.
        </p>
      </div>

      {/* Upload Form Always Visible on Top */}
      <form
        onSubmit={handleSubmit}
        className="glass-surface-strong rounded-3xl p-5 sm:p-6 space-y-5 border border-slate-200"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-xl font-semibold text-slate-950">
            {isNew ? 'Upload New Event Video' : `Editing: ${editing.title}`}
          </h3>
          {!isNew && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Cancel Edit
            </button>
          )}
        </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Video Title *
              </label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="e.g., 55th Annual Day Stage Highlights"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Event Name *
              </label>
              <input
                type="text"
                required
                value={editing.eventName}
                onChange={(e) => setEditing({ ...editing, eventName: e.target.value })}
                placeholder="e.g., Annual Day, Sports Day, Farewell"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Year *
              </label>
              <input
                type="text"
                required
                value={editing.year}
                onChange={(e) => setEditing({ ...editing, year: e.target.value })}
                placeholder="2026"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Display Order
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={editing.displayOrder}
                onChange={(e) =>
                  setEditing({ ...editing, displayOrder: Number(e.target.value) || 0 })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-800">
              Event Video (Direct Gallery Upload — Thumbnail Auto-Captured) *
            </label>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:p-4 flex flex-col sm:flex-row gap-4 items-center sm:items-start">
              <div className="w-full sm:w-44 aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-900 shadow-xs shrink-0 flex items-center justify-center">
                {editingPreviewPoster ? (
                  <LazyImage
                    src={editingPreviewPoster}
                    alt={editing.title || 'Auto video thumbnail preview'}
                    fallbackType="event"
                    fallbackName={editing.eventName || 'Video'}
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                ) : editingParsed.kind === 'direct' ? (
                  <video
                    src={`${editingParsed.srcUrl}#t=0.5`}
                    preload="metadata"
                    muted
                    playsInline
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-slate-400 text-[11px] px-3 text-center">
                    <Film className="w-6 h-6 text-slate-500" aria-hidden="true" />
                    <span>No video yet</span>
                  </div>
                )}
              </div>

              <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <label
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 active:scale-[0.98] text-xs sm:text-sm font-semibold text-blue-900 cursor-pointer transition-all ${
                      uploadingVideo ? 'opacity-70 pointer-events-none' : ''
                    }`}
                  >
                    {uploadingVideo ? (
                      <Loader2 className="w-4 h-4 animate-spin text-blue-700" aria-hidden="true" />
                    ) : (
                      <Upload className="w-4 h-4 text-blue-700" aria-hidden="true" />
                    )}
                    <span>
                      {uploadingVideo
                        ? `Uploading ${videoProgress}%`
                        : editing.videoUrl
                          ? 'Replace Video'
                          : 'Upload Video from Gallery'}
                    </span>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={handleUploadVideoFile}
                      disabled={uploadingVideo}
                      aria-label="Upload Video from Gallery"
                      className="sr-only"
                    />
                  </label>

                  {uploadingVideo && (
                    <button
                      type="button"
                      onClick={() => cancelVideoRef.current?.()}
                      className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                  )}

                  {editing.videoUrl && !uploadingVideo && (
                    <button
                      type="button"
                      onClick={() => {
                        const prevVideo = editing.videoUrl;
                        const prevThumb = editing.thumbnailUrl;
                        setEditing((prev) => ({ ...prev, videoUrl: '', thumbnailUrl: '' }));
                        if (prevVideo) onDiscardUnsavedUrl?.(prevVideo);
                        const prevVideoKey = getManagedCloudinaryAssetKey(prevVideo);
                        const prevThumbKey = getManagedCloudinaryAssetKey(prevThumb);
                        if (prevThumb && (!prevVideoKey || prevThumbKey !== prevVideoKey)) {
                          onDiscardUnsavedUrl?.(prevThumb);
                        }
                      }}
                      className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      Remove Video
                    </button>
                  )}
                </div>

                {uploadingVideo ? (
                  <div className="space-y-1 pt-0.5">
                    <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-blue-700 transition-all duration-150"
                        style={{ width: `${Math.max(4, videoProgress)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Uploading {videoFileLabel} · {videoProgress}% complete
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {editing.videoUrl
                      ? 'Video uploaded and its preview thumbnail was captured automatically from the video.'
                      : 'Choose an MP4 or WebM video directly from your phone or computer gallery. Its thumbnail photo is generated automatically.'}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Short Description (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={600}
              value={editing.description ?? ''}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              placeholder="Brief highlight summary of this school event video..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex justify-end gap-2">
            {!isNew && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              disabled={saving || uploadingVideo}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : isNew ? 'Save Video' : 'Update Video'}
            </button>
          </div>
        </form>

      <div className="space-y-3">
        <h3 className="font-display text-xl font-semibold text-slate-950">
          Uploaded Videos ({ordered.length})
        </h3>
        {ordered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500">
            No event videos uploaded yet. Upload one from your gallery above and it will appear right here.
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {ordered.map((vid) => {
          const parsed = parseVideoSource(vid.videoUrl);
          const poster = resolveVideoThumbnailUrl(vid);
          return (
            <div
              key={vid.id}
              className="glass-surface rounded-2xl overflow-hidden border border-slate-200/80 flex flex-col"
            >
              <div className="relative aspect-video bg-slate-900">
                {poster ? (
                  <LazyImage
                    src={poster}
                    alt={vid.title}
                    fallbackType="event"
                    fallbackName={vid.eventName}
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                ) : parsed.kind === 'direct' ? (
                  <video
                    src={`${parsed.srcUrl}#t=0.5`}
                    preload="metadata"
                    muted
                    playsInline
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <LazyImage
                    src={undefined}
                    alt={vid.title}
                    fallbackType="event"
                    fallbackName={vid.eventName}
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                )}
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/70 text-white text-[10px] font-medium">
                  <Film className="w-3 h-3" /> {vid.eventName}
                </span>
                {vid.isSample && (
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-amber-100/95 text-amber-900 text-[9px] font-semibold uppercase tracking-wide">
                    Demo
                  </span>
                )}
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-white/90 text-slate-900 font-mono-tabular text-[10px] font-semibold">
                  #{vid.displayOrder} · {vid.year}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h4 className="font-display text-lg font-semibold text-slate-950 line-clamp-1">
                    {vid.title}
                  </h4>
                  {vid.description && (
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {vid.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNew(false);
                      setEditing({ ...vid });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:text-blue-800"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(vid.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        </div>
        )}
      </div>
    </div>
  );
}
