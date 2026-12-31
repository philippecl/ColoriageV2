import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link2, Plus, Search, Upload } from 'lucide-react';
import { useI18n } from '../../i18n';
import { readFileAsUploadPayload } from '../../lib/imageMeta';
import type { SearchQuota, SearchResult, UploadPayload } from '../../types';
import type { TaggingTarget } from '../TaggingModal';

export function ParentDiscoverTab({
  quota,
  onSearch,
  onOpenTagging,
  onUploadReady,
}: {
  quota: SearchQuota;
  onSearch: (query: string) => Promise<SearchResult[]>;
  onOpenTagging: (target: TaggingTarget) => void;
  onUploadReady: (payload: UploadPayload, previewUrl: string) => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [lineArtHelper, setLineArtHelper] = useState(true);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const runSearch = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;
    setSearching(true);
    setError(null);
    setSearched(true);
    try {
      const fullQuery = lineArtHelper ? `${trimmed} coloring page black and white` : trimmed;
      const items = await onSearch(fullQuery);
      setResults(items);
    } catch {
      setError(t.errors.DEFAULT);
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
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
            className="min-h-11 px-4 rounded-2xl border font-bold text-sm flex items-center gap-2 cursor-pointer"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
          >
            <Upload className="w-4 h-4" />
            <span>{t.discover.uploadButton}</span>
          </button>
          <button
            type="button"
            onClick={handlePasteUrl}
            className="min-h-11 px-4 rounded-2xl border font-bold text-sm flex items-center gap-2 cursor-pointer"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
          >
            <Link2 className="w-4 h-4" />
            <span>{t.discover.pasteUrlButton}</span>
          </button>
        </div>

        <span
          className="px-3 py-1 rounded-full text-xs font-bold border"
          style={{ borderColor: 'var(--color-border)' }}
        >
          {t.discover.quotaLabel}: {quota.used}/{quota.cap}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.discover.searchPlaceholder}
          className="flex-1 min-h-12 rounded-2xl border px-4"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
        />
        <button
          type="submit"
          disabled={searching}
          className="min-h-12 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <Search className="w-4 h-4" />
          <span>{searching ? t.discover.searching : t.discover.searchButton}</span>
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs font-semibold mr-3 cursor-pointer">
          <input
            type="checkbox"
            checked={lineArtHelper}
            onChange={(e) => setLineArtHelper(e.target.checked)}
            className="accent-blue-600"
          />
          <span>{t.discover.lineArtHelper}</span>
        </label>
        {t.discover.quickChips.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => {
              setQuery(chip);
              runSearch(chip);
            }}
            className="px-3 py-1 rounded-full border text-xs font-bold hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
          >
            {chip}
          </button>
        ))}
      </div>

      {error && (
        <p className="text-sm font-bold text-red-600" role="alert">
          {error}
        </p>
      )}

      {searched && !searching && results.length === 0 && (
        <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
          {t.discover.noResults}
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {results.map((item, idx) => (
          <div
            key={`${item.image_url}-${idx}`}
            className="rounded-2xl border overflow-hidden flex flex-col"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
          >
            <div className="paper-frame h-40 flex items-center justify-center p-2">
              <img src={item.thumbnail_url} alt={item.title} className="max-h-full max-w-full object-contain" />
            </div>
            <div className="p-2.5 flex flex-col gap-1.5">
              <div className="text-[11px] truncate" style={{ color: 'var(--color-muted)' }}>
                {item.source_domain} · {item.width}×{item.height}
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenTagging({
                    mode: 'create-url',
                    previewUrl: item.thumbnail_url,
                    imageUrl: item.image_url,
                    width: item.width,
                    height: item.height,
                  })
                }
                className="min-h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.discover.addDrawing}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
