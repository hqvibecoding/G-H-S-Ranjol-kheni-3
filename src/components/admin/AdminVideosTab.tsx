import React, { useRef, useState } from 'react';
import { Edit3, Film, Loader2, Save, Trash2, Upload, X } from 'lucide-react';
import type { CollegeVideo } from '../../types/portal';
import { uploadPortalVideo } from '../../services/portalService';
import { formatBytes } from '../../utils/mediaUpload';
import { parseVideoSource, sortVideos, validateVideoInput } from '../../utils/portalLogic';
import { LazyImage } from '../ui/LazyImage';
import { AdminImageField } from './AdminImageField';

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
      setEditing((prev) => ({ ...prev, videoUrl: url }));
      if (previousVideoUrl && previousVideoUrl !== url) {
        onDiscardUnsavedUrl?.(previousVideoUrl);
      }
      onSuccessToast('Video uploaded successfully.');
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
    const candidate: CollegeVideo = {
      ...editing,
      title: editing.title.trim(),
      eventName: editing.eventName.trim(),
      videoUrl: editing.videoUrl.trim(),
      thumbnailUrl: (editing.thumbnailUrl ?? '').trim(),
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

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950">
          Step 4 · Event Videos
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Upload a school event video or paste a YouTube / Vimeo link below. Uploaded videos appear right underneath with Edit and Delete buttons.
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

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Video URL (YouTube, Vimeo, or direct MP4/WebM link) *
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                required
                value={editing.videoUrl}
                onChange={(e) => setEditing({ ...editing, videoUrl: e.target.value })}
                placeholder="https://www.youtube.com/watch?v=... or https://.../video.mp4"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <label
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-semibold text-blue-900 cursor-pointer shrink-0 transition-colors ${
                  uploadingVideo ? 'opacity-70 pointer-events-none' : ''
                }`}
              >
                {uploadingVideo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{uploadingVideo ? `Uploading ${videoProgress}%` : 'Upload Video'}</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleUploadVideoFile}
                  disabled={uploadingVideo}
                  className="sr-only"
                />
              </label>
              {uploadingVideo && (
                <button
                  type="button"
                  onClick={() => cancelVideoRef.current?.()}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              )}
            </div>
            {uploadingVideo && (
              <div className="space-y-1 pt-1">
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-blue-700 transition-all duration-150"
                    style={{ width: `${Math.max(4, videoProgress)}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Uploading {videoFileLabel} · {videoProgress}% complete (resumable stream)
                </p>
              </div>
            )}
          </div>

          <AdminImageField
            label="Thumbnail / Poster Image (Optional — auto-uses YouTube thumbnail if blank)"
            value={editing.thumbnailUrl ?? ''}
            onChange={(url) => setEditing({ ...editing, thumbnailUrl: url })}
            cloudName={cloudName}
            uploadPreset={uploadPreset}
            fallbackType="event"
            previewName={editing.eventName || 'Video Poster'}
            onDiscardUnsavedUrl={onDiscardUnsavedUrl}
            onErrorToast={onErrorToast}
          />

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
              disabled={saving}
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
            No event videos uploaded yet. Add one above and it will appear right here with a Delete button.
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {ordered.map((vid) => {
          const parsed = parseVideoSource(vid.videoUrl);
          const poster =
            vid.thumbnailUrl ||
            (parsed.kind === 'youtube' ? parsed.thumbnailUrl : undefined);
          return (
            <div
              key={vid.id}
              className="glass-surface rounded-2xl overflow-hidden border border-slate-200/80 flex flex-col"
            >
              <div className="relative aspect-video bg-slate-900">
                <LazyImage
                  src={poster}
                  alt={vid.title}
                  fallbackType="event"
                  fallbackName={vid.eventName}
                  wrapperClassName="w-full h-full"
                  className="w-full h-full object-cover"
                />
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
