import React, { useMemo, useState } from 'react';
import { Award, Edit3, Plus, Save, Star, Trash2 } from 'lucide-react';
import type { AcademicResult } from '../../types/portal';
import { getOrderedResultBanners, slugifyId } from '../../utils/portalLogic';
import { LazyImage } from '../ui/LazyImage';
import { AdminImageField } from './AdminImageField';

interface AdminResultsTabProps {
  results: AcademicResult[];
  cloudName?: string;
  uploadPreset?: string;
  onSave: (item: AcademicResult, isNew: boolean) => Promise<void>;
  onDelete: (id: string) => void;
  onDiscardUnsavedUrl?: (url: string) => void;
  onErrorToast: (msg: string) => void;
}

function makeBlankResult(defaultYearOffset = 0, markCurrent = false): AcademicResult {
  const year = new Date().getFullYear() - defaultYearOffset;
  const label = `${year - 1}-${year}`;
  return {
    id: slugifyId('res', label),
    academicYear: label,
    overallPassPercentage: 98,
    sciencePassPercentage: 98,
    commercePassPercentage: 98,
    artsPassPercentage: 98,
    distinctionCount: 100,
    topScoreSummary: `${label} Board Results`,
    achievementsNote: '',
    bannerImageUrl: '',
    shortDescription: '',
    isCurrent: markCurrent,
    isSample: false,
  };
}

export function AdminResultsTab({
  results,
  cloudName,
  uploadPreset,
  onSave,
  onDelete,
  onDiscardUnsavedUrl,
  onErrorToast,
}: AdminResultsTabProps) {
  const ordered = useMemo(() => getOrderedResultBanners(results), [results]);
  const [editing, setEditing] = useState<AcademicResult>(() =>
    makeBlankResult(0, results.length === 0)
  );
  const [isNew, setIsNew] = useState(true);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setIsNew(true);
    setEditing(makeBlankResult(0, ordered.length === 0));
  };

  const handleSetLatest = async (target: AcademicResult) => {
    setSaving(true);
    try {
      const previousCurrents = ordered.filter((r) => r.isCurrent && r.id !== target.id);
      for (const prev of previousCurrents) {
        await onSave({ ...prev, isCurrent: false }, false);
      }
      await onSave({ ...target, isCurrent: true }, false);
    } catch (err) {
      onErrorToast(err instanceof Error ? err.message : 'Failed to update latest result.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const yearLabel = editing.academicYear.trim();
    const desc = (editing.shortDescription ?? '').trim();
    if (yearLabel.length < 4 || yearLabel.length > 20) {
      onErrorToast('Enter a valid Academic Year (e.g., 2025-2026).');
      return;
    }
    if (!editing.bannerImageUrl?.trim()) {
      onErrorToast('Please upload the Result Banner Photo.');
      return;
    }
    if (desc.length < 4) {
      onErrorToast('Enter a short description (at least 4 characters).');
      return;
    }

    setSaving(true);
    try {
      const recordId = isNew ? slugifyId('res', yearLabel) : editing.id;
      const shouldBeCurrent = editing.isCurrent || ordered.length === 0;
      if (shouldBeCurrent) {
        const previousCurrents = ordered.filter((r) => r.isCurrent && r.id !== recordId);
        for (const prev of previousCurrents) {
          await onSave({ ...prev, isCurrent: false }, false);
        }
      }
      await onSave(
        {
          ...editing,
          id: recordId,
          academicYear: yearLabel,
          shortDescription: desc.slice(0, 600),
          topScoreSummary: `${yearLabel} Results Banner`,
          achievementsNote: desc.slice(0, 600),
          isCurrent: shouldBeCurrent,
          isSample: false,
        },
        isNew
      );
      resetForm();
    } catch (err) {
      onErrorToast(err instanceof Error ? err.message : 'Failed to save result banner.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950">
          Step 5 · Result Banners (Multi-Year)
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Upload 3, 4, 5 or more years of result banners (e.g., 2025-2026, 2024-2025, 2023-2024). Visitors see one clean featured banner and slide smoothly between all uploaded years.
        </p>
      </div>

      {/* Upload Form Always On Top */}
      <form
        onSubmit={handleSubmit}
        className="glass-surface-strong rounded-3xl p-5 sm:p-6 space-y-5 border border-slate-200"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-xl font-semibold text-slate-950">
            {isNew ? 'Upload New Year Result Banner' : `Editing: ${editing.academicYear}`}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Academic Year *
            </label>
            <input
              type="text"
              required
              value={editing.academicYear}
              onChange={(e) => setEditing((prev) => ({ ...prev, academicYear: e.target.value }))}
              placeholder="e.g., 2025-2026 or 2023-2024"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <label className="inline-flex items-center gap-2.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/80 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(editing.isCurrent)}
              onChange={(e) => setEditing((prev) => ({ ...prev, isCurrent: e.target.checked }))}
              className="w-4 h-4 rounded accent-blue-700"
            />
            <span className="text-xs sm:text-sm font-medium text-slate-800">
              Show as Latest / Default Result first
            </span>
          </label>
        </div>

        <AdminImageField
          label="Result Banner Photo *"
          value={editing.bannerImageUrl ?? ''}
          onChange={(url) => setEditing((prev) => ({ ...prev, bannerImageUrl: url }))}
          cloudName={cloudName}
          uploadPreset={uploadPreset}
          fallbackType="campus"
          previewName={editing.academicYear || 'Result Banner'}
          onDiscardUnsavedUrl={onDiscardUnsavedUrl}
          onErrorToast={onErrorToast}
        />

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Short Caption / Description *
          </label>
          <textarea
            required
            rows={3}
            maxLength={600}
            value={editing.shortDescription ?? ''}
            onChange={(e) => setEditing((prev) => ({ ...prev, shortDescription: e.target.value }))}
            placeholder="e.g., 100% SSLC Pass Rate at GOVT High School, Ranjol Kheni with top distinction scholars."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {!isNew && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Another Year
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : isNew ? 'Save Result Banner' : 'Update Result Banner'}
          </button>
        </div>
      </form>

      {/* All Uploaded Year Banners */}
      <div className="space-y-3">
        <h3 className="font-display text-xl font-semibold text-slate-950">
          Uploaded Result Banners ({ordered.length})
        </h3>

        {ordered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500">
            No result banners uploaded yet. Upload your first year banner above.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ordered.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm flex flex-col"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                  <LazyImage
                    src={item.bannerImageUrl}
                    alt={`${item.academicYear} result banner`}
                    imgWidth={640}
                    fallbackType="campus"
                    fallbackName={item.academicYear}
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-tabular font-semibold text-slate-900">
                        {item.academicYear}
                      </span>
                      {item.isCurrent && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-medium text-blue-800">
                            <Award className="w-3 h-3" aria-hidden="true" />
                            Latest
                          </span>
                        </>
                      )}
                      {item.isSample && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-amber-700 font-medium">Demo</span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {item.shortDescription || item.achievementsNote}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    {!item.isCurrent && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSetLatest(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-medium text-blue-800 hover:bg-blue-100 cursor-pointer disabled:opacity-50"
                      >
                        <Star className="w-3.5 h-3.5" />
                        Set Latest
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsNew(false);
                        setEditing({
                          ...item,
                          shortDescription: item.shortDescription ?? item.achievementsNote ?? '',
                        });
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
