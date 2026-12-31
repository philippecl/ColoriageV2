import { useState, type FormEvent } from 'react';
import { createApiClient } from '../api/client';
import { useI18n } from '../i18n';
import { setApiUrl } from '../lib/cache';
import type { BootstrapData } from '../types';

export function SetupUrlCard({
  onConnected,
}: {
  onConnected: (url: string, data: BootstrapData) => void;
}) {
  const { t } = useI18n();
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed.startsWith('https://script.google.com/')) {
      setError(t.setup.invalidUrl);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient(trimmed);
      const data = await client.bootstrap();
      setApiUrl(trimmed);
      onConnected(trimmed, data);
    } catch {
      setError(t.setup.failed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-3xl border p-8 shadow-sm"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <h1 className="font-display text-3xl font-bold mb-2">{t.setup.title}</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--color-muted)' }}>
          {t.setup.subtitle}
        </p>

        <label className="block text-sm font-bold mb-2" htmlFor="apps-script-url">
          {t.setup.label}
        </label>
        <input
          id="apps-script-url"
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={t.setup.placeholder}
          className="w-full min-h-12 rounded-2xl border px-4 text-base mb-4"
          style={{
            backgroundColor: 'var(--color-canvas)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-ink)',
          }}
        />

        {error && (
          <p className="text-sm font-semibold text-red-600 mb-4" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-12 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-semibold text-lg transition disabled:opacity-60"
        >
          {loading ? t.setup.connecting : t.setup.connect}
        </button>
      </form>
    </div>
  );
}
