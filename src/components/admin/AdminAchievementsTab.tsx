import React, { useState } from 'react';
import { Edit3, Save, Trash2 } from 'lucide-react';
import type { AchievementPhoto } from '../../types/portal';
import {
  slugifyId,
  sortAchievements,
  validateAchievementInput,
} from '../../utils/portalLogic';
import { LazyImage } from '../ui/LazyImage';
import { AdminImageField } from './AdminImageField';

interface AdminAchievementsTabProps {
  achievements: AchievementPhoto[];
  cloudName?: string;
  uploadPreset?: string;
  onSave: (item: AchievementPhoto, isNew: boolean) => Promise<void>;
  onDelete: (id: string) => void;
  onDiscardUnsavedUrl?: (url: string) => void;
  onErrorToast: (msg: string) => void;
}

function makeBlankAchievement(order: number): AchievementPhoto {
  return {
    id: slugifyId('ach', 'photo'),
    title: '',
    photoUrl: '',
    description: '',
    year: String(new Date().getFullYear()),
    displayOrder: order,
    isSample: false,
  };
}

export function AdminAchievementsTab({
  achievements,
  cloudName,
  uploadPreset,
  onSave,
  onDelete,
  onDiscardUnsavedUrl,
  onErrorToast,
}: AdminAchievementsTabProps) {
  const ordered = sortAchievements(achievements);
  const [editing, setEditing] = useState<AchievementPhoto>(() =>
    makeBlankAchievement(ordered.length + 1)
  );
  const [isNew, setIsNew] = useState(true);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setIsNew(true);
    setEditing(makeBlankAchievement(ordered.length + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const candidate: AchievementPhoto = {
      ...editing,
      id: isNew ? slugifyId('ach', editing.title || 'photo') : editing.id,
      title: editing.title.trim(),
      photoUrl: editing.photoUrl.trim(),
      description: (editing.description ?? '').trim(),
      year: editing.year.trim(),
      isSample: false,
    };

    const err = validateAchievementInput(candidate);
    if (err) {
      onErrorToast(err);
      return;
    }

    setSaving(true);
    try {
      await onSave(candidate, isNew);
      resetForm();
    } catch (error) {
      onErrorToast(
        error instanceof Error ? error.message : 'Failed to save achievement photo.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950">
          Step 8 · Achievements (Photos Only)
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Dedicated section for uploading school achievement photos — awards, certificates, shields, and proud recognition moments.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="glass-surface-strong rounded-3xl p-5 sm:p-6 space-y-5 border border-slate-200"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-xl font-semibold text-slate-950">
            {isNew ? 'Upload Achievement Photo' : `Editing: ${editing.title}`}
          </h3>
          {!isNew && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Achievement Title *
            </label>
            <input
              type="text"
              required
              value={editing.title}
              onChange={(e) => setEditing((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g., District Science Exhibition First Prize"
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

        <AdminImageField
          label="Achievement Photo *"
          value={editing.photoUrl}
          onChange={(url) => setEditing((prev) => ({ ...prev, photoUrl: url }))}
          cloudName={cloudName}
          uploadPreset={uploadPreset}
          fallbackType="sport"
          previewName={editing.title || 'Achievement'}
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
            onChange={(e) => setEditing((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Brief note about the award, recognition, or event..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex justify-end gap-2">
          {!isNew && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : isNew ? 'Save Achievement Photo' : 'Update Photo'}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        <h3 className="font-display text-xl font-semibold text-slate-950">
          Uploaded Achievement Photos ({ordered.length})
        </h3>

        {ordered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500">
            No achievement photos uploaded yet. Upload your first photo above.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ordered.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-slate-100">
                  <LazyImage
                    src={item.photoUrl}
                    alt={item.title}
                    imgWidth={640}
                    fallbackType="sport"
                    fallbackName={item.title}
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 font-mono-tabular">
                      <span className="font-semibold text-blue-800">{item.year}</span>
                      <span aria-hidden="true">·</span>
                      <span>#{item.displayOrder}</span>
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
                    {item.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {item.description}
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
