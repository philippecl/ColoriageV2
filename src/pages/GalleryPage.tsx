import { useEffect, useMemo, useState } from 'react';
import { Shuffle, Sparkles } from 'lucide-react';
import { TopBar } from '../components/TopBar';
import { useI18n } from '../i18n';
import { computeAge } from '../lib/age';
import { driveThumbnailUrl } from '../lib/imageMeta';
import { getEligibleDrawings, pickRandomBatch } from '../lib/selection';
import type { CooldownEntry, Drawing, Kid } from '../types';

function GalleryTile({
  drawing,
  lang,
  onSelect,
  fetchImageFallback,
}: {
  drawing: Drawing;
  lang: 'fr' | 'nl';
  onSelect: (d: Drawing) => void;
  fetchImageFallback: (driveFileId: string) => Promise<string | null>;
}) {
  const { t } = useI18n();
  const [src, setSrc] = useState(() => driveThumbnailUrl(drawing.drive_file_id, 600));
  const [triedFallback, setTriedFallback] = useState(false);

  useEffect(() => {
    setSrc(driveThumbnailUrl(drawing.drive_file_id, 600));
    setTriedFallback(false);
  }, [drawing.drive_file_id]);

  const handleError = async () => {
    if (triedFallback) return;
    setTriedFallback(true);
    const dataUrl = await fetchImageFallback(drawing.drive_file_id);
    if (dataUrl) setSrc(dataUrl);
  };

  const label =
    (lang === 'nl' ? drawing.character_nl || drawing.subject_nl : drawing.character_fr || drawing.subject_fr) ||
    t.gallery.general;

  return (
    <button
      type="button"
      onClick={() => onSelect(drawing)}
      className="group relative rounded-2xl border-2 overflow-hidden flex flex-col shadow-sm hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer"
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-border)',
      }}
    >
      <div className="paper-frame flex-1 w-full aspect-[4/3] flex items-center justify-center p-2 overflow-hidden">
        <img
          src={src}
          alt={label}
          onError={handleError}
          className="max-w-full max-h-full object-contain"
        />
      </div>
      <div
        className="px-2 py-1 text-xs font-bold truncate text-center"
        style={{ color: 'var(--color-muted)' }}
      >
        {label}
      </div>
    </button>
  );
}

export function GalleryPage({
  kid,
  drawings,
  cooldownEntry: _cooldownEntry,
  cooldownMinutes: _cooldownMinutes,
  nowMs,
  onBack,
  onOpenParent,
  onSelectDrawing,
  fetchImageFallback,
}: {
  kid: Kid;
  drawings: Drawing[];
  cooldownEntry?: CooldownEntry;
  cooldownMinutes: number;
  nowMs: number;
  onBack: () => void;
  onOpenParent: () => void;
  onSelectDrawing: (drawing: Drawing) => void;
  fetchImageFallback: (driveFileId: string) => Promise<string | null>;
}) {
  const { lang, t } = useI18n();
  const eligible = useMemo(
    () => getEligibleDrawings(drawings, kid, new Date(nowMs)),
    [drawings, kid, Math.floor(nowMs / 60_000)]
  );
  const [batch, setBatch] = useState<Drawing[]>(() => pickRandomBatch(eligible, 15));

  useEffect(() => {
    setBatch((prev) => {
      const eligibleIds = new Set(eligible.map((d) => d.id));
      const stillValid = prev.filter((d) => eligibleIds.has(d.id));
      if (stillValid.length === Math.min(15, eligible.length) && stillValid.length > 0) {
        return stillValid;
      }
      return pickRandomBatch(eligible, 15);
    });
  }, [eligible]);

  const handleShuffle = () => {
    setBatch((prev) =>
      pickRandomBatch(
        eligible,
        15,
        prev.map((d) => d.id)
      )
    );
  };

  const age = computeAge(kid.birthdate, new Date(nowMs));

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        title={`${kid.avatar_emoji} ${kid.name} · ${age} ${t.kidPicker.yearsOld}`}
        onBack={onBack}
        onOpenParent={onOpenParent}
        centerSlot={
          eligible.length > 0 ? (
            <button
              type="button"
              onClick={handleShuffle}
              className="min-h-12 px-5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-semibold text-base flex items-center gap-2 transition cursor-pointer"
            >
              <Shuffle className="w-5 h-5" />
              <span>{t.gallery.shuffle}</span>
            </button>
          ) : undefined
        }
      />

      <main className="flex-1 flex flex-col p-3 sm:p-4 max-w-[1440px] mx-auto w-full gap-3">
        {eligible.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-4">
            <Sparkles className="w-12 h-12 text-amber-500" />
            <h2 className="font-display text-2xl font-bold">{t.gallery.emptyTitle}</h2>
            <p className="text-base" style={{ color: 'var(--color-muted)' }}>
              {t.gallery.emptyBody}
            </p>
            <button
              type="button"
              onClick={onOpenParent}
              className="min-h-12 px-6 rounded-2xl bg-blue-600 text-white font-display font-semibold cursor-pointer"
            >
              {t.kidPicker.openParent}
            </button>
          </div>
        ) : (
          <>
            {eligible.length < 15 && (
              <p className="text-xs font-semibold text-center" style={{ color: 'var(--color-muted)' }}>
                {t.gallery.smallPool} ({eligible.length} {t.gallery.poolCount})
              </p>
            )}

            <div className="grid grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4" data-testid="gallery-grid">
              {batch.map((drawing) => (
                <GalleryTile
                  key={drawing.id}
                  drawing={drawing}
                  lang={lang}
                  onSelect={onSelectDrawing}
                  fetchImageFallback={fetchImageFallback}
                />
              ))}
            </div>

            <div className="sm:hidden flex justify-center pt-2">
              <button
                type="button"
                onClick={handleShuffle}
                className="min-h-12 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Shuffle className="w-5 h-5" />
                <span>{t.gallery.shuffle}</span>
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
