import { useEffect, useState } from 'react';
import { Lock, Printer, X } from 'lucide-react';
import { CooldownRing } from './CooldownRing';
import { PinModal, type PinVerifyResult } from './PinModal';
import { useI18n } from '../i18n';
import { getCooldownStatus } from '../lib/cooldown';
import { driveThumbnailUrl } from '../lib/imageMeta';
import { getPrintCrisp, setPrintCrisp } from '../lib/cache';
import type { CooldownEntry, Drawing, Kid } from '../types';

export function PrintPreviewModal({
  drawing,
  kid: _kid,
  cooldownEntry,
  cooldownMinutes,
  nowMs,
  isOffline,
  printerSetupDone,
  printerNote: initialPrinterNote,
  onClose,
  onImageReady,
  onRequestPrint,
  onVerifyOverridePin,
  onConfirmPrinterSetup,
  fetchImageFallback,
}: {
  drawing: Drawing | null;
  kid: Kid;
  cooldownEntry?: CooldownEntry;
  cooldownMinutes: number;
  nowMs: number;
  isOffline: boolean;
  printerSetupDone: boolean;
  printerNote: string;
  onClose: () => void;
  onImageReady?: (src: string, crisp: boolean) => void;
  onRequestPrint: (opts: { drawing: Drawing; imageSrc: string; overridePin?: string }) => Promise<void>;
  onVerifyOverridePin: (pin: string) => Promise<PinVerifyResult>;
  onConfirmPrinterSetup: (note: string) => Promise<void>;
  fetchImageFallback: (driveFileId: string) => Promise<string | null>;
}) {
  const { lang, t } = useI18n();
  const [imageSrc, setImageSrc] = useState('');
  const [triedFallback, setTriedFallback] = useState(false);
  const [crisp, setCrisp] = useState<boolean>(() => getPrintCrisp());
  const [pinOpen, setPinOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [printerNote, setPrinterNote] = useState(initialPrinterNote);

  useEffect(() => {
    if (!drawing) return;
    const initial = driveThumbnailUrl(drawing.drive_file_id, 2000);
    setImageSrc(initial);
    setTriedFallback(false);
    onImageReady?.(initial, crisp);
  }, [drawing?.id]);

  useEffect(() => {
    setPrintCrisp(crisp);
    if (imageSrc) onImageReady?.(imageSrc, crisp);
  }, [crisp, imageSrc]);

  if (!drawing) return null;

  const cd = getCooldownStatus(cooldownEntry, cooldownMinutes, nowMs);
  const label =
    (lang === 'nl'
      ? drawing.character_nl || drawing.subject_nl
      : drawing.character_fr || drawing.subject_fr) || t.gallery.general;

  const handleImageError = async () => {
    if (triedFallback) return;
    setTriedFallback(true);
    const dataUrl = await fetchImageFallback(drawing.drive_file_id);
    if (dataUrl) {
      setImageSrc(dataUrl);
      onImageReady?.(dataUrl, crisp);
    }
  };

  const triggerPrint = async (overridePin?: string) => {
    if (isOffline || printing) return;
    setPrinting(true);
    try {
      await onRequestPrint({ drawing, imageSrc, overridePin });
    } finally {
      setPrinting(false);
    }
  };

  const handleOverrideVerify = async (pin: string): Promise<PinVerifyResult> => {
    const res = await onVerifyOverridePin(pin);
    if (res.ok) {
      setPinOpen(false);
      await triggerPrint(pin);
    }
    return res;
  };

  return (
    <div
      className="no-print fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.preview.title}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-3 border-b"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold truncate">{label}</h2>
            <p className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>
              {drawing.orientation === 'landscape'
                ? t.preview.orientationLandscape
                : t.preview.orientationPortrait}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.app.close}
            className="min-h-12 min-w-12 rounded-2xl flex items-center justify-center hover:opacity-70 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-6 flex flex-col lg:flex-row gap-6 items-center">
          <div className="paper-frame flex-1 w-full max-h-[55vh] rounded-2xl p-4 flex items-center justify-center border">
            <img
              src={imageSrc}
              alt={label}
              onError={handleImageError}
              className="max-w-full max-h-[50vh] object-contain"
            />
          </div>

          <div className="w-full lg:w-72 flex flex-col gap-4 shrink-0">
            <label className="flex items-center gap-3 cursor-pointer text-sm font-semibold">
              <input
                type="checkbox"
                checked={crisp}
                onChange={(e) => setCrisp(e.target.checked)}
                className="w-5 h-5 accent-blue-600"
              />
              <span>{t.preview.crispLabel}</span>
            </label>

            {!printerSetupDone && (
              <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs space-y-2">
                <div className="font-bold text-amber-800 dark:text-amber-200">
                  {t.preview.airprintTitle}
                </div>
                <p className="text-amber-900/90 dark:text-amber-100/90">{t.preview.airprintBody}</p>
                <input
                  type="text"
                  value={printerNote}
                  onChange={(e) => setPrinterNote(e.target.value)}
                  placeholder={t.preview.airprintNotePlaceholder}
                  className="w-full rounded-xl border px-3 py-1.5 text-xs bg-white text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => onConfirmPrinterSetup(printerNote)}
                  className="w-full rounded-xl bg-amber-500 text-slate-950 font-bold py-2 cursor-pointer"
                >
                  {t.preview.airprintDone}
                </button>
              </div>
            )}

            {cd.active ? (
              <div
                className="rounded-2xl border p-4 flex flex-col items-center text-center gap-3"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <div className="font-display font-bold text-base">{t.preview.cooldownTitle}</div>
                <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  {t.preview.cooldownSubtitle}
                </div>
                <CooldownRing remainingMs={cd.remainingMs} totalMs={cd.totalMs} size={80} />
                <button
                  type="button"
                  disabled={isOffline}
                  onClick={() => setPinOpen(true)}
                  className="w-full min-h-12 rounded-2xl border font-bold text-sm flex items-center justify-center gap-2 hover:opacity-80 disabled:opacity-50 cursor-pointer"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <Lock className="w-4 h-4" />
                  <span>{t.preview.parentOverride}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isOffline || printing}
                onClick={() => triggerPrint()}
                className="w-full min-h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-xl flex items-center justify-center gap-2.5 disabled:opacity-50 transition cursor-pointer"
              >
                <Printer className="w-6 h-6" />
                <span>
                  {isOffline
                    ? t.preview.offlineDisabled
                    : printing
                      ? t.preview.printing
                      : t.preview.print}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      <PinModal
        open={pinOpen}
        title={t.preview.parentOverride}
        onClose={() => setPinOpen(false)}
        onVerify={handleOverrideVerify}
      />
    </div>
  );
}
