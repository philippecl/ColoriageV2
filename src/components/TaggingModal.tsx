import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { ApiError } from '../api/client';
import { useI18n } from '../i18n';
import { deriveOrientation, isLowResolution } from '../lib/imageMeta';
import type { Drawing, DrawingMetadataInput, Orientation } from '../types';

export interface TaggingTarget {
  mode: 'create-url' | 'create-upload' | 'edit';
  previewUrl: string;
  width: number;
  height: number;
  imageUrl?: string;
  drawing?: Drawing;
}

export function TaggingModal({
  target,
  existingCharactersFr,
  existingCharactersNl,
  onClose,
  onSave,
}: {
  target: TaggingTarget | null;
  existingCharactersFr: string[];
  existingCharactersNl: string[];
  onClose: () => void;
  onSave: (metadata: DrawingMetadataInput) => Promise<void>;
}) {
  const { t } = useI18n();
  const [minAge, setMinAge] = useState(3);
  const [maxAge, setMaxAge] = useState(10);
  const [characterFr, setCharacterFr] = useState('');
  const [characterNl, setCharacterNl] = useState('');
  const [subjectFr, setSubjectFr] = useState('');
  const [subjectNl, setSubjectNl] = useState('');
  const [orientation, setOrientation] = useState<Orientation>('portrait');
  const [active, setActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!target) return;
    if (target.mode === 'edit' && target.drawing) {
      setMinAge(target.drawing.min_age);
      setMaxAge(target.drawing.max_age);
      setCharacterFr(target.drawing.character_fr);
      setCharacterNl(target.drawing.character_nl);
      setSubjectFr(target.drawing.subject_fr);
      setSubjectNl(target.drawing.subject_nl);
      setOrientation(target.drawing.orientation);
      setActive(target.drawing.active);
    } else {
      setMinAge(3);
      setMaxAge(10);
      setCharacterFr('');
      setCharacterNl('');
      setSubjectFr('');
      setSubjectNl('');
      setOrientation(deriveOrientation(target.width, target.height));
      setActive(true);
    }
    setError(null);
    setSaving(false);
  }, [target]);

  if (!target) return null;

  const lowRes = isLowResolution(target.width, target.height);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!subjectFr.trim() || !subjectNl.trim()) {
      setError(t.tagging.validationRequired);
      return;
    }
    if (minAge > maxAge) {
      setError(t.tagging.validationAge);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        min_age: minAge,
        max_age: maxAge,
        character_fr: characterFr.trim(),
        character_nl: characterNl.trim(),
        subject_fr: subjectFr.trim(),
        subject_nl: subjectNl.trim(),
        orientation,
        width: target.width,
        height: target.height,
        source_url: target.imageUrl,
        ...(target.mode === 'edit' ? { active } : {}),
      });
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'HOTLINK_BLOCKED') {
        setError(t.tagging.hotlinkError);
      } else if (err instanceof ApiError && err.message) {
        setError(`${t.errors.DEFAULT} (${err.message})`);
      } else {
        setError(t.errors.DEFAULT);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl max-h-[92vh] overflow-auto rounded-3xl border p-6 shadow-2xl space-y-4"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">
            {target.mode === 'edit' ? t.tagging.titleEdit : t.tagging.titleCreate}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.app.close}
            className="min-h-12 min-w-12 rounded-2xl flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="paper-frame rounded-2xl p-3 flex items-center justify-center max-h-48 border">
          <img src={target.previewUrl} alt="" className="max-h-40 object-contain" />
        </div>

        {lowRes && (
          <div className="rounded-2xl bg-amber-100 text-amber-900 px-4 py-2 text-sm font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {t.tagging.lowResWarning} ({target.width}×{target.height})
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-bold">
            {t.tagging.minAge}
            <input
              type="number"
              min={0}
              max={18}
              value={minAge}
              onChange={(e) => setMinAge(Number(e.target.value))}
              className="mt-1 w-full min-h-11 rounded-xl border px-3"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
            />
          </label>
          <label className="text-sm font-bold">
            {t.tagging.maxAge}
            <input
              type="number"
              min={0}
              max={18}
              value={maxAge}
              onChange={(e) => setMaxAge(Number(e.target.value))}
              className="mt-1 w-full min-h-11 rounded-xl border px-3"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-sm font-bold">
            {t.tagging.characterFr}
            <input
              list="chars-fr-list"
              type="text"
              value={characterFr}
              onChange={(e) => setCharacterFr(e.target.value)}
              className="mt-1 w-full min-h-11 rounded-xl border px-3"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
            />
            <datalist id="chars-fr-list">
              {existingCharactersFr.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="text-sm font-bold">
            {t.tagging.characterNl}
            <input
              list="chars-nl-list"
              type="text"
              value={characterNl}
              onChange={(e) => setCharacterNl(e.target.value)}
              className="mt-1 w-full min-h-11 rounded-xl border px-3"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
            />
            <datalist id="chars-nl-list">
              {existingCharactersNl.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-sm font-bold">
            {t.tagging.subjectFr}
            <input
              type="text"
              value={subjectFr}
              onChange={(e) => setSubjectFr(e.target.value)}
              className="mt-1 w-full min-h-11 rounded-xl border px-3"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
            />
          </label>
          <label className="text-sm font-bold">
            {t.tagging.subjectNl}
            <input
              type="text"
              value={subjectNl}
              onChange={(e) => setSubjectNl(e.target.value)}
              className="mt-1 w-full min-h-11 rounded-xl border px-3"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="text-sm font-bold flex items-center gap-2">
            {t.tagging.orientation}:
            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as Orientation)}
              className="rounded-xl border px-3 py-2"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
            >
              <option value="portrait">{t.tagging.portrait}</option>
              <option value="landscape">{t.tagging.landscape}</option>
            </select>
          </label>

          {target.mode === 'edit' && (
            <label className="text-sm font-bold flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-5 h-5 accent-blue-600"
              />
              <span>{t.tagging.active}</span>
            </label>
          )}
        </div>

        {error && (
          <p className="text-sm font-bold text-red-600" role="alert">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 px-5 rounded-2xl border font-bold cursor-pointer"
            style={{ borderColor: 'var(--color-border)' }}
          >
            {t.app.cancel}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-12 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold disabled:opacity-50 cursor-pointer"
          >
            {t.app.save}
          </button>
        </div>
      </form>
    </div>
  );
}
