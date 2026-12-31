import { useState, useEffect } from 'react';
import { Delete, X } from 'lucide-react';
import { useI18n } from '../i18n';

export type PinVerifyResult =
  | { ok: true }
  | { ok: false; code: string; retryAfterSeconds?: number };

export function PinModal({
  open,
  title,
  onClose,
  onVerify,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onVerify: (pin: string) => Promise<PinVerifyResult>;
}) {
  const { t } = useI18n();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setPin('');
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  if (!open) return null;

  const appendDigit = (digit: string) => {
    if (pin.length >= 8 || submitting) return;
    setError(null);
    setPin((prev) => prev + digit);
  };

  const handleDelete = () => {
    if (submitting) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async () => {
    if (pin.length < 4 || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await onVerify(pin);
      if (res.ok) {
        onClose();
      } else if (res.code === 'LOCKED_OUT') {
        const secs = res.retryAfterSeconds ?? 900;
        const mins = Math.ceil(secs / 60);
        setError(`${t.pin.lockedOut} ${mins} ${t.pin.minutes}.`);
        setPin('');
      } else {
        setError(t.pin.wrong);
        setPin('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-xs rounded-3xl border p-6 shadow-xl"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.app.close}
            className="min-h-12 min-w-12 rounded-2xl flex items-center justify-center hover:opacity-70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm mb-4" style={{ color: 'var(--color-muted)' }}>
          {t.pin.enter}
        </p>

        <div
          className="h-12 rounded-2xl border flex items-center justify-center gap-2 mb-3"
          style={{
            backgroundColor: 'var(--color-canvas)',
            borderColor: 'var(--color-border)',
          }}
        >
          {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
            <span
              key={i}
              className={`w-3.5 h-3.5 rounded-full ${
                i < pin.length ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-sm font-bold text-red-600 text-center mb-3" role="alert">
            {error}
          </p>
        )}

        <div className="grid grid-cols-3 gap-2 mb-3">
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendDigit(d)}
              className="min-h-14 rounded-2xl border font-display text-2xl font-bold hover:opacity-80 active:scale-95 transition cursor-pointer"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
              }}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={handleDelete}
            aria-label={t.pin.clear}
            className="min-h-14 rounded-2xl border flex items-center justify-center hover:opacity-80 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--color-canvas)',
              borderColor: 'var(--color-border)',
            }}
          >
            <Delete className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => appendDigit('0')}
            className="min-h-14 rounded-2xl border font-display text-2xl font-bold hover:opacity-80 active:scale-95 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--color-canvas)',
              borderColor: 'var(--color-border)',
            }}
          >
            0
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={pin.length < 4 || submitting}
            className="min-h-14 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-sm disabled:opacity-50 transition cursor-pointer"
          >
            {t.pin.submit}
          </button>
        </div>
      </div>
    </div>
  );
}
