import React, { useRef, useState } from 'react';
import {
  Edit3,
  Film,
  Image as ImageIcon,
  Loader2,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DrawingItem, DrawingMediaType } from '../../types/portal';
import { uploadPortalVideo } from '../../services/portalService';
import { formatBytes } from '../../utils/mediaUpload';
import {
  deriveCloudinaryVideoThumbnail,
  getManagedCloudinaryAssetKey,
  parseVideoSource,
  resolveVideoThumbnailUrl,
  slugifyId,
  sortDrawings,
  validateDrawingInput,
} from '../../utils/portalLogic';
import { LazyImage } from '../ui/LazyImage';
import { AdminImageField } from './AdminImageField';

interface AdminDrawingsTabProps {
  drawings: DrawingItem[];
  cloudName?: string;
  uploadPreset?: string;
  onSave: (item: DrawingItem, isNew: boolean) => Promise<void>;
  onDelete: (id: string) => void;
  onDiscardUnsavedUrl?: (url: string) => void;
  onErrorToast: (msg: string) => void;
  onSuccessToast: (msg: string) => void;
}

function makeBlankDrawing(order: number, mediaType: DrawingMediaType = 'image'): DrawingItem {
  return {
    id: slugifyId('drw', mediaType),
    title: '',
    mediaType,
    mediaUrl: '',
    thumbnailUrl: '',
    artistName: '',
    medium: '',
    description: '',
    year: String(new Date().getFullYear()),
    displayOrder: order,
    isSample: false,
  };
}

export function AdminDrawingsTab({
  drawings,
  cloudName,
  uploadPreset,
  onSave,
  onDelete,
  onDiscardUnsavedUrl,
  onErrorToast,
  onSuccessToast,
}: AdminDrawingsTabProps) {
  const ordered = sortDrawings(drawings);
  const [editing, setEditing] = useState<DrawingItem>(() =>
    makeBlankDrawing(ordered.length + 1)
  );
  const [isNew, setIsNew] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoFileLabel, setVideoFileLabel] = useState('');
  const cancelVideoRef = useRef<(() => void) | null>(null);

  const resetForm = (nextType: DrawingMediaType = editing.mediaType) => {
    setIsNew(true);
    setEditing(makeBlankDrawing(ordered.length + 1, nextType));
  };

  const handleSwitchMediaType = (nextType: DrawingMediaType) => {
    if (nextType === editing.mediaType) return;
    if (editing.mediaUrl) {
      const prevUrl = editing.mediaUrl;
      const prevThumb = editing.thumbnailUrl;
      const prevKey = getManagedCloudinaryAssetKey(prevUrl);
      const thumbKey = getManagedCloudinaryAssetKey(prevThumb);
      onDiscardUnsavedUrl?.(prevUrl);
      if (prevThumb && (!prevKey || thumbKey !== prevKey)) {
        onDiscardUnsavedUrl?.(prevThumb);
      }
    }
    setEditing((prev) => ({
      ...prev,
      mediaType: nextType,
      mediaUrl: '',
      thumbnailUrl: '',
    }));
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
      const prevUrl = editing.mediaUrl;
      const prevThumb = editing.thumbnailUrl;
      const autoThumb = deriveCloudinaryVideoThumbnail(url) ?? '';
      setEditing((prev) => ({
        ...prev,
        mediaType: 'video',
        mediaUrl: url,
        thumbnailUrl: autoThumb,
      }));
      if (prevUrl && prevUrl !== url) {
        onDiscardUnsavedUrl?.(prevUrl);
      }
      const prevKey = getManagedCloudinaryAssetKey(prevUrl);
      const prevThumbKey = getManagedCloudinaryAssetKey(prevThumb);
      if (prevThumb && prevThumb !== autoThumb && (!prevKey || prevThumbKey !== prevKey)) {
        onDiscardUnsavedUrl?.(prevThumb);
      }
      onSuccessToast('Drawing video uploaded! Thumbnail captured automatically from the video.');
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
    const cleanUrl = editing.mediaUrl.trim();
    if (!cleanUrl) {
      onErrorToast(
        editing.mediaType === 'video'
          ? 'Please select and upload a drawing video from your gallery first.'
          : 'Please upload a drawing photo first.'
      );
      return;
    }

    const autoThumb =
      editing.mediaType === 'video'
        ? deriveCloudinaryVideoThumbnail(cleanUrl) ?? (editing.thumbnailUrl ?? '').trim()
        : '';

    const candidate: DrawingItem = {
      ...editing,
      id: isNew ? slugifyId('drw', editing.title || editing.mediaType) : editing.id,
      title: editing.title.trim(),
      mediaType: editing.mediaType,
      mediaUrl: cleanUrl,
      thumbnailUrl: autoThumb,
      artistName: (editing.artistName ?? '').trim(),
      medium: (editing.medium ?? '').trim(),
      description: (editing.description ?? '').trim(),
      year: editing.year.trim(),
      isSample: false,
    };

    const err = validateDrawingInput(candidate);
    if (err) {
      onErrorToast(err);
      return;
    }

    setSaving(true);
    try {
      await onSave(candidate, isNew);
      resetForm(editing.mediaType);
    } catch (error) {
      onErrorToast(error instanceof Error ? error.message : 'Failed to save drawing.');
    } finally {
      setSaving(false);
    }
  };

  const parsedEditingVideo =
    editing.mediaType === 'video' ? parseVideoSource(editing.mediaUrl) : null;
  const editingVideoPoster =
    editing.mediaType === 'video'
      ? resolveVideoThumbnailUrl({
          videoUrl: editing.mediaUrl,
          thumbnailUrl: editing.thumbnailUrl,
        })
      : undefined;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950">
          Step 7 · Drawing Gallery (Photos &amp; Videos)
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Upload student drawings, sketches, paintings, or drawing videos directly from your gallery. Video thumbnails are captured automatically.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="glass-surface-strong rounded-3xl p-5 sm:p-6 space-y-5 border border-slate-200"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl font-semibold text-slate-950">
            {isNew ? 'Upload Drawing Photo or Video' : `Editing: ${editing.title}`}
          </h3>
          {!isNew && (
            <button
              type="button"
              onClick={() => resetForm('image')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {/* Media Type Selector */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-700">Media Type *</span>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70">
            <button
              type="button"
              disabled={uploadingVideo}
              onClick={() => handleSwitchMediaType('image')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                editing.mediaType === 'image'
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              Drawing Photo
            </button>
            <button
              type="button"
              disabled={uploadingVideo}
              onClick={() => handleSwitchMediaType('video')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                editing.mediaType === 'video'
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
              Drawing Video
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Drawing Title *
            </label>
            <input
              type="text"
              required
              value={editing.title}
              onChange={(e) => setEditing((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g., Monsoon Hills Watercolor"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Student / Artist Name (Optional)
            </label>
            <input
              type="text"
              value={editing.artistName ?? ''}
              onChange={(e) => setEditing((prev) => ({ ...prev, artistName: e.target.value }))}
              placeholder="e.g., Kavya Nair"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Class / Medium (Optional)
            </label>
            <input
              type="text"
              value={editing.medium ?? ''}
              onChange={(e) => setEditing((prev) => ({ ...prev, medium: e.target.value }))}
              placeholder="e.g., Pencil Sketch · Class 9"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Year *
              </label>
              <input
                type="text"
                required
                value={editing.year}
                onChange={(e) => setEditing((prev) => ({ ...prev, year: e.target.value }))}
                placeholder="2026"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Order
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={editing.displayOrder}
                onChange={(e) =>
                  setEditing((prev) => ({
                    ...prev,
                    displayOrder: Number(e.target.value) || 0,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </div>

        {editing.mediaType === 'image' ? (
          <AdminImageField
            label="Drawing Photo *"
            value={editing.mediaUrl}
            onChange={(url) => setEditing((prev) => ({ ...prev, mediaUrl: url }))}
            cloudName={cloudName}
            uploadPreset={uploadPreset}
            fallbackType="event"
            previewName={editing.title || 'Drawing'}
            onDiscardUnsavedUrl={onDiscardUnsavedUrl}
            onErrorToast={onErrorToast}
          />
        ) : (
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-800">
              Drawing Video (Direct Gallery Upload — Thumbnail Auto-Captured) *
            </label>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:p-4 flex flex-col sm:flex-row gap-4 items-center sm:items-start">
              <div className="w-full sm:w-44 aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-900 shrink-0 flex items-center justify-center">
                {editingVideoPoster ? (
                  <LazyImage
                    src={editingVideoPoster}
                    alt={editing.title || 'Auto video thumbnail'}
                    fallbackType="event"
                    fallbackName="Drawing Video"
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                ) : parsedEditingVideo?.kind === 'direct' ? (
                  <video
                    src={`${parsedEditingVideo.srcUrl}#t=0.5`}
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
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs sm:text-sm font-semibold text-blue-900 cursor-pointer transition-colors ${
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
                        : editing.mediaUrl
                        ? 'Replace Video'
                        : 'Upload Video from Gallery'}
                    </span>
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
                      className="inline-flex items-center gap-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                  )}

                  {editing.mediaUrl && !uploadingVideo && (
                    <button
                      type="button"
                      onClick={() => {
                        const prevVideo = editing.mediaUrl;
                        const prevThumb = editing.thumbnailUrl;
                        setEditing((prev) => ({ ...prev, mediaUrl: '', thumbnailUrl: '' }));
                        if (prevVideo) onDiscardUnsavedUrl?.(prevVideo);
                        const prevKey = getManagedCloudinaryAssetKey(prevVideo);
                        const prevThumbKey = getManagedCloudinaryAssetKey(prevThumb);
                        if (prevThumb && (!prevKey || prevThumbKey !== prevKey)) {
                          onDiscardUnsavedUrl?.(prevThumb);
                        }
                      }}
                      className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      Remove Video
                    </button>
                  )}
                </div>

                {uploadingVideo ? (
                  <div className="space-y-1">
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
                    Choose an MP4 or WebM drawing video directly from your gallery. Its preview thumbnail is captured automatically.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Short Description (Optional)
          </label>
          <textarea
            rows={2}
            maxLength={600}
            value={editing.description ?? ''}
            onChange={(e) => setEditing((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Brief note about the artwork, inspiration, or art exhibition..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex justify-end gap-2">
          {!isNew && (
            <button
              type="button"
              onClick={() => resetForm('image')}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
          <button
            type="submit"
            disabled={saving || uploadingVideo}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : isNew ? 'Save Drawing' : 'Update Drawing'}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        <h3 className="font-display text-xl font-semibold text-slate-950">
          Uploaded Drawings ({ordered.length})
        </h3>
        {ordered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500">
            No drawings uploaded yet. Add a drawing photo or video above.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ordered.map((item) => {
              const isVideo = item.mediaType === 'video';
              const parsed = isVideo ? parseVideoSource(item.mediaUrl) : null;
              const poster = isVideo
                ? resolveVideoThumbnailUrl({
                    videoUrl: item.mediaUrl,
                    thumbnailUrl: item.thumbnailUrl,
                  })
                : item.mediaUrl;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-slate-100">
                    {poster ? (
                      <LazyImage
                        src={poster}
                        alt={item.title}
                        imgWidth={640}
                        fallbackType="event"
                        fallbackName={item.title}
                        wrapperClassName="w-full h-full"
                        className="w-full h-full object-cover"
                      />
                    ) : parsed?.kind === 'direct' ? (
                      <video
                        src={`${parsed.srcUrl}#t=0.5`}
                        preload="metadata"
                        muted
                        playsInline
                        className="w-full h-full object-cover pointer-events-none"
                      />
                    ) : null}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span className="font-semibold text-blue-800">
                          {isVideo ? 'Video' : 'Photo'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          #{item.displayOrder} · {item.year}
                        </span>
                        {item.isSample && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 font-medium">Demo</span>
                          </>
                        )}
                      </div>
                      <h4 className="font-display text-lg font-semibold text-slate-950 line-clamp-1">
                        {item.title}
                      </h4>
                      {(item.artistName || item.medium) && (
                        <p className="text-xs text-slate-500 line-clamp-1">
                          {[item.artistName, item.medium].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNew(false);
                          setEditing({ ...item });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:text-blue-800 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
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
