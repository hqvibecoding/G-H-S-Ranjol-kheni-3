import React, { useEffect, useState } from 'react';
import { Award, Save, Trash2 } from 'lucide-react';
import type { AcademicResult } from '../../types/portal';
import { getFeaturedResultBanner } from '../../utils/portalLogic';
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

function buildInitialDraft(existing: AcademicResult | null): AcademicResult {
  if (existing) {
    return {
      ...existing,
      shortDescription: existing.shortDescription ?? existing.achievementsNote ?? '',
      isCurrent: true,
    };
  }
  const year = new Date().getFullYear();
  return {
    id: 'featured_result_banner',
    academicYear: `${year - 1}-${year}`,
    overallPassPercentage: 98,
    sciencePassPercentage: 98,
    commercePassPercentage: 98,
    artsPassPercentage: 98,
    distinctionCount: 100,
    topScoreSummary: `${year - 1}-${year} Board Results`,
    achievementsNote: 'Official featured result banner published via Admin Studio.',
    bannerImageUrl: '',
    shortDescription: '',
    isCurrent: true,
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
  const featured = getFeaturedResultBanner(results);
  const [draft, setDraft] = useState<AcademicResult>(() => buildInitialDraft(featured));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(buildInitialDraft(featured));
  }, [featured?.id, featured?.academicYear, featured?.bannerImageUrl, featured?.shortDescription]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const yearLabel = draft.academicYear.trim();
    const desc = (draft.shortDescription ?? '').trim();
    if (yearLabel.length < 4 || yearLabel.length > 20) {
      onErrorToast('Enter a valid Academic Year (e.g., 2025-2026).');
      return;
    }
    if (!draft.bannerImageUrl?.trim()) {
      onErrorToast('Please upload the Result Banner Photo.');
      return;
    }
    if (desc.length < 4) {
      onErrorToast('Enter a short description (at least 4 characters).');
      return;
    }

    setSaving(true);
    try {
      const isNew = !featured;
      await onSave(
        {
          ...draft,
          id: featured ? featured.id : 'featured_result_banner',
          academicYear: yearLabel,
          shortDescription: desc.slice(0, 600),
          topScoreSummary: `${yearLabel} Results Banner`,
          achievementsNote: desc.slice(0, 600),
          isCurrent: true,
          isSample: false,
        },
        isNew
      );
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
          Step 5 · Result Banner
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Upload one large result banner photo with its year and short description. It appears right below with a Delete button.
        </p>
      </div>

      {/* Upload Form Always On Top */}
      <form
        onSubmit={handleSubmit}
        className="glass-surface-strong rounded-3xl p-5 sm:p-6 space-y-5 border border-slate-200"
      >
        <div className="space-y-1.5 max-w-xs">
          <label className="block text-xs font-medium text-slate-700">
            Academic Year *
          </label>
          <input
            type="text"
            required
            value={draft.academicYear}
            onChange={(e) => setDraft((prev) => ({ ...prev, academicYear: e.target.value }))}
            placeholder="2025-2026"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <AdminImageField
          label="Large Result Banner Photo *"
          value={draft.bannerImageUrl ?? ''}
          onChange={(url) => setDraft((prev) => ({ ...prev, bannerImageUrl: url }))}
          cloudName={cloudName}
          uploadPreset={uploadPreset}
          fallbackType="campus"
          previewName={draft.academicYear || 'Result Banner'}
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
            value={draft.shortDescription ?? ''}
            onChange={(e) => setDraft((prev) => ({ ...prev, shortDescription: e.target.value }))}
            placeholder="e.g., 100% SSLC Pass Rate at GOVT High School, Ranjol Kheni with top distinction scholars."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Result Photo'}
          </button>
        </div>
      </form>

      {/* Uploaded Result Directly Underneath with Delete Button */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-xl font-semibold text-slate-950">
            Uploaded Result Banner
          </h3>
          {featured && (
            <button
              type="button"
              onClick={() => onDelete(featured.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Result
            </button>
          )}
        </div>

        {draft.bannerImageUrl ? (
          <div className="rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-lg">
            <div className="relative w-full overflow-hidden bg-slate-50">
              <LazyImage
                src={draft.bannerImageUrl}
                alt={`${draft.academicYear} featured result banner preview`}
                imgWidth={1200}
                fallbackType="campus"
                fallbackName={draft.academicYear}
                wrapperClassName="w-full"
                loadingMinHeightClass="min-h-[200px] sm:min-h-[280px]"
                className="block w-full h-auto max-h-[60vh] object-contain mx-auto"
              />
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-white/95 backdrop-blur-md text-xs font-mono-tabular font-semibold text-slate-900 shadow-sm border border-slate-200/70">
                {draft.academicYear || 'Year'}
              </span>
              <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-800/95 text-white text-[11px] font-medium shadow-sm">
                <Award className="w-3 h-3" /> {featured?.isSample ? 'Featured Result · Demo' : 'Featured Result'}
              </span>
            </div>
            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-slate-700 line-clamp-2">
                {draft.shortDescription || 'No description added yet.'}
              </p>
              {featured && (
                <button
                  type="button"
                  onClick={() => onDelete(featured.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500">
            No result banner uploaded yet. Upload a photo above and click Save Result Photo.
          </div>
        )}
      </div>
    </div>
  );
}
