import { useState, type FormEvent } from 'react';
import { ExternalLink } from 'lucide-react';
import { useI18n } from '../../i18n';
import type { Lang, PublicSettings } from '../../types';

export function ParentSettingsTab({
  settings,
  sheetUrl,
  driveFolderUrl,
  apiUrl,
  onSaveSettings,
  onChangePin,
}: {
  settings: PublicSettings;
  sheetUrl: string;
  driveFolderUrl: string;
  apiUrl: string;
  onSaveSettings: (patch: Partial<PublicSettings>) => Promise<void>;
  onChangePin: (newPin: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [cooldownMinutes, setCooldownMinutes] = useState(settings.cooldown_minutes);
  const [defaultLanguage, setDefaultLanguage] = useState<Lang>(settings.default_language);
  const [printerNote, setPrinterNote] = useState(settings.printer_note);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [pinErr, setPinErr] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    await onSaveSettings({
      cooldown_minutes: cooldownMinutes,
      default_language: defaultLanguage,
      printer_note: printerNote,
    });
    setSavedMsg(t.settings.saved);
  };

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPinErr(null);
    setPinMsg(null);
    if (!/^\d{4,8}$/.test(newPin)) {
      setPinErr(t.settings.pinInvalid);
      return;
    }
    if (newPin !== confirmPin) {
      setPinErr(t.settings.pinMismatch);
      return;
    }
    await onChangePin(newPin);
    setNewPin('');
    setConfirmPin('');
    setPinMsg(t.settings.pinChanged);
  };

  return (
    <div className="space-y-6 max-w-xl">
      <form
        onSubmit={handleSave}
        className="rounded-2xl border p-4 space-y-4"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
      >
        <label className="block text-sm font-bold">
          {t.settings.cooldownMinutes}
          <input
            type="number"
            min={0}
            max={240}
            value={cooldownMinutes}
            onChange={(e) => setCooldownMinutes(Number(e.target.value))}
            className="mt-1 w-full min-h-11 rounded-xl border px-3"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
          />
        </label>

        <label className="block text-sm font-bold">
          {t.settings.defaultLanguage}
          <select
            value={defaultLanguage}
            onChange={(e) => setDefaultLanguage(e.target.value as Lang)}
            className="mt-1 w-full min-h-11 rounded-xl border px-3"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
          >
            <option value="fr">Français (FR)</option>
            <option value="nl">Nederlands (NL)</option>
          </select>
        </label>

        <label className="block text-sm font-bold">
          {t.settings.printerNote}
          <input
            type="text"
            value={printerNote}
            onChange={(e) => setPrinterNote(e.target.value)}
            className="mt-1 w-full min-h-11 rounded-xl border px-3"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
          />
        </label>

        {savedMsg && <p className="text-sm font-bold text-emerald-600">{savedMsg}</p>}
        <button
          type="submit"
          className="min-h-11 px-5 rounded-xl bg-blue-600 text-white font-bold text-sm cursor-pointer"
        >
          {t.app.save}
        </button>
      </form>

      <form
        onSubmit={handlePinSubmit}
        className="rounded-2xl border p-4 space-y-3"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
      >
        <h3 className="font-display text-lg font-bold">{t.settings.changePinTitle}</h3>
        <input
          type="password"
          inputMode="numeric"
          placeholder={t.settings.newPin}
          value={newPin}
          onChange={(e) => setNewPin(e.target.value)}
          className="w-full min-h-11 rounded-xl border px-3"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
        />
        <input
          type="password"
          inputMode="numeric"
          placeholder={t.settings.confirmPin}
          value={confirmPin}
          onChange={(e) => setConfirmPin(e.target.value)}
          className="w-full min-h-11 rounded-xl border px-3"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
        />
        {pinErr && (
          <p className="text-sm font-bold text-red-600" role="alert">
            {pinErr}
          </p>
        )}
        {pinMsg && <p className="text-sm font-bold text-emerald-600">{pinMsg}</p>}
        <button
          type="submit"
          className="min-h-11 px-5 rounded-xl bg-slate-800 text-white font-bold text-sm cursor-pointer"
        >
          {t.settings.changePinTitle}
        </button>
      </form>

      <div className="flex flex-wrap gap-3">
        {sheetUrl && (
          <a
            href={sheetUrl}
            target="_blank"
            rel="noreferrer"
            className="min-h-11 px-4 rounded-xl border font-bold text-sm inline-flex items-center gap-2"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
          >
            <ExternalLink className="w-4 h-4" />
            <span>{t.settings.openSheet}</span>
          </a>
        )}
        {driveFolderUrl && (
          <a
            href={driveFolderUrl}
            target="_blank"
            rel="noreferrer"
            className="min-h-11 px-4 rounded-xl border font-bold text-sm inline-flex items-center gap-2"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
          >
            <ExternalLink className="w-4 h-4" />
            <span>{t.settings.openDrive}</span>
          </a>
        )}
      </div>

      <div className="text-xs break-all" style={{ color: 'var(--color-muted)' }}>
        <strong>{t.settings.apiUrlLabel}:</strong> {apiUrl}
      </div>
    </div>
  );
}
