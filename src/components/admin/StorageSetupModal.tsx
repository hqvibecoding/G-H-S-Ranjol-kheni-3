import React, { useEffect, useState } from 'react';
import {
  Check,
  CloudUpload,
  Copy,
  ExternalLink,
  HardDrive,
  RefreshCw,
  Save,
} from 'lucide-react';
import firebaseConfig from '../../../firebase-applet-config.json';
import { GlassModal } from '../ui/GlassModal';

interface StorageSetupModalProps {
  open: boolean;
  onClose: () => void;
  cloudName: string;
  uploadPreset: string;
  firebaseBucketExists: boolean | null;
  serverCloudinaryReady?: boolean | null;
  serverCloudinaryDiagnostic?: string | null;
  onRecheckServerCloudinary?: () => Promise<void>;
  onSaveCloudinary: (cloudName: string, uploadPreset: string) => Promise<void>;
  onRecheckFirebaseStorage: () => Promise<void>;
}

const SECRET_KEYS = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
] as const;

const STORAGE_RULES_SNIPPET = `rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /portal/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.email == '<YOUR_AUTHORIZED_ADMIN_EMAIL>';
    }
  }
}`;

export function StorageSetupModal({
  open,
  onClose,
  cloudName,
  uploadPreset,
  serverCloudinaryReady,
  serverCloudinaryDiagnostic,
  onRecheckServerCloudinary,
  onSaveCloudinary,
  onRecheckFirebaseStorage,
}: StorageSetupModalProps) {
  const [nameInput, setNameInput] = useState(cloudName);
  const [presetInput, setPresetInput] = useState(uploadPreset);
  const [saving, setSaving] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [recheckingServer, setRecheckingServer] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNameInput(cloudName);
      setPresetInput(uploadPreset);
      setLocalError(null);
    }
  }, [open, cloudName, uploadPreset]);

  const projectId = firebaseConfig.projectId || 'fresh-vim-zv85f';
  const firebaseStorageUrl = `https://console.firebase.google.com/project/${projectId}/storage`;

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      window.setTimeout(() => setCopiedKey((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      setLocalError('Could not copy automatically. Select and copy the text manually.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanPreset = presetInput.trim();
    if (!cleanName || !cleanPreset) {
      setLocalError('Enter both Cloud Name and Unsigned Upload Preset.');
      return;
    }
    setLocalError(null);
    setSaving(true);
    try {
      await onSaveCloudinary(cleanName, cleanPreset);
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to save Cloudinary settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleRecheck = async () => {
    setRechecking(true);
    try {
      await onRecheckFirebaseStorage();
    } finally {
      setRechecking(false);
    }
  };

  const handleRecheckServer = async () => {
    if (!onRecheckServerCloudinary) return;
    setRecheckingServer(true);
    try {
      await onRecheckServerCloudinary();
    } finally {
      setRecheckingServer(false);
    }
  };

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      title="One-Time Upload Setup"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-sm text-slate-700">
        {serverCloudinaryReady ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-950">
            <strong>Direct photo &amp; video uploads are active!</strong> Your Cloudinary secrets stay safely on the server. Close this popup and upload directly.
          </div>
        ) : (
          (() => {
            const diagLower = (serverCloudinaryDiagnostic ?? '').toLowerCase();
            const isRoutingOrHttpError =
              diagLower.includes('http ') ||
              diagLower.includes('html instead of json') ||
              diagLower.includes('could not reach') ||
              diagLower.includes('timed out');
            return (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <CloudUpload className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-indigo-950 text-sm">
                      {isRoutingOrHttpError
                        ? 'Server Upload Endpoint Unavailable'
                        : 'Add 3 Secrets Once for Direct Uploads'}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {isRoutingOrHttpError ? (
                        <>
                          The upload server API is not reachable yet on this deployment. Push the latest repository changes to GitHub, verify these 3 exact variable names in{' '}
                          <strong>Netlify → Environment variables</strong> (All scopes), trigger a fresh{' '}
                          <strong>Redeploy</strong>, and click <strong>Verify Now</strong> below:
                        </>
                      ) : (
                        <>
                          For security, secrets are kept off the frontend. Add these 3 exact names in{' '}
                          <strong>Netlify → Environment variables</strong> (then <strong>Redeploy</strong> the site) or in AI Studio{' '}
                          <strong>Settings → Secrets</strong>, and click <strong>Verify Now</strong> below:
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {SECRET_KEYS.map((key) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-950 text-slate-100 px-3 py-2"
                    >
                      <code className="text-[11px] font-mono truncate">{key}</code>
                      <button
                        type="button"
                        onClick={() => handleCopy(key, key)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[10px] font-semibold shrink-0"
                      >
                        {copiedKey === key ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedKey === key ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  ))}
                </div>

                {serverCloudinaryDiagnostic && (
                  <p className="text-[11px] font-medium text-amber-950 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 break-words">
                    Status: {serverCloudinaryDiagnostic}
                  </p>
                )}

                {onRecheckServerCloudinary && (
                  <button
                    type="button"
                    onClick={handleRecheckServer}
                    disabled={recheckingServer}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
                  >
                    <RefreshCw className={`w-4 h-4 ${recheckingServer ? 'animate-spin' : ''}`} />
                    {recheckingServer ? 'Checking...' : 'Verify Now'}
                  </button>
                )}
              </div>
            );
          })()
        )}

        <p className="text-xs text-slate-500 leading-relaxed px-1">
          School text data (teachers, events, results, sports, history) already saves directly to{' '}
          <strong>Firestore</strong> ({firebaseConfig.firestoreDatabaseId}).
        </p>

        {/* Collapsible backup options to keep modal clean */}
        <details className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <summary className="px-4 py-3 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-50 select-none">
            Backup storage options (Unsigned Cloudinary · Firebase Storage)
          </summary>
          <div className="px-4 pb-4 pt-2 space-y-4 border-t border-slate-100 text-xs">
            <form onSubmit={handleSave} className="space-y-2.5 pt-1">
              <strong className="text-slate-900 block">Unsigned Cloudinary Preset</strong>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Cloud Name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <input
                  type="text"
                  value={presetInput}
                  onChange={(e) => setPresetInput(e.target.value)}
                  placeholder="Unsigned Preset"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              {localError && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {localError}
                </p>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Preset'}
              </button>
            </form>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                  <HardDrive className="w-3.5 h-3.5 text-slate-600" />
                  Firebase Storage
                </span>
                <a
                  href={firebaseStorageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  Console <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="relative">
                <pre className="rounded-xl bg-slate-950 text-slate-100 p-3 pr-16 text-[10px] overflow-x-auto leading-relaxed">
                  {STORAGE_RULES_SNIPPET}
                </pre>
                <button
                  type="button"
                  onClick={() => handleCopy(STORAGE_RULES_SNIPPET, 'rules')}
                  className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[10px] font-semibold"
                >
                  {copiedKey === 'rules' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedKey === 'rules' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <button
                type="button"
                onClick={handleRecheck}
                disabled={rechecking}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 disabled:opacity-60"
              >
                {rechecking ? 'Checking...' : 'Check Firebase Storage'}
              </button>
            </div>
          </div>
        </details>
      </div>
    </GlassModal>
  );
}
