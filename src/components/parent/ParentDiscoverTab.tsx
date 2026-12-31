import { useRef, useState, type ChangeEvent } from 'react';
import { FolderSync, Link2, Upload } from 'lucide-react';
import { useI18n } from '../../i18n';
import { readFileAsUploadPayload } from '../../lib/imageMeta';
import type { SearchQuota, SearchResult, UploadPayload } from '../../types';
import type { TaggingTarget } from '../TaggingModal';

export function ParentDiscoverTab({
  onOpenTagging,
  onUploadReady,
  onSyncDrive,
}: {
  quota?: SearchQuota;
  onSearch?: (query: string) => Promise<SearchResult[]>;
  onOpenTagging: (target: TaggingTarget) => void;
  onUploadReady: (payload: UploadPayload, previewUrl: string) => void;
  onSyncDrive?: () => Promise<number>;
}) {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const payload = await readFileAsUploadPayload(file);
      const previewUrl = `data:${payload.mime_type};base64,${payload.base64_data}`;
      onUploadReady(payload, previewUrl);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'DEFAULT';
      setError(t.errors[code as keyof typeof t.errors] || t.errors.DEFAULT);
    } finally {
      e.target.value = '';
    }
  };

  const handlePasteUrl = () => {
    const url = window.prompt(t.discover.pasteUrlPrompt);
    if (!url || !url.trim()) return;
    onOpenTagging({
      mode: 'create-url',
      previewUrl: url.trim(),
      imageUrl: url.trim(),
      width: 0,
      height: 0,
    });
  };

  const handleSync = async () => {
    if (!onSyncDrive || syncing) return;
    setSyncing(true);
    setError(null);
    setSyncMsg(null);
    try {
      const added = await onSyncDrive();
      setSyncMsg(`${added} ${t.discover.syncDone}`);
    } catch (err) {
      setError(err instanceof Error && err.message ? `${t.errors.DEFAULT} (${err.message})` : t.errors.DEFAULT);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {onSyncDrive && (
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="min-h-14 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-base flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <FolderSync className="w-5 h-5" />
            <span>{syncing ? t.discover.syncing : t.discover.syncDriveButton}</span>
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="min-h-14 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-base flex items-center gap-2 cursor-pointer"
        >
          <Upload className="w-5 h-5" />
          <span>{t.discover.uploadButton}</span>
        </button>
        <button
          type="button"
          onClick={handlePasteUrl}
          className="min-h-14 px-6 rounded-2xl border font-display font-bold text-base flex items-center gap-2 cursor-pointer"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
        >
          <Link2 className="w-5 h-5" />
          <span>{t.discover.pasteUrlButton}</span>
        </button>
      </div>

      {syncMsg && (
        <p className="text-sm font-bold text-emerald-600" role="status">
          {syncMsg}
        </p>
      )}
      {error && (
        <p className="text-sm font-bold text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
