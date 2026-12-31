import type { ReactNode } from 'react';
import { ArrowLeft, Lock, Moon, Sun } from 'lucide-react';
import { useI18n } from '../i18n';
import { useTheme } from '../lib/theme';

export function TopBar({
  title,
  onBack,
  onOpenParent,
  centerSlot,
}: {
  title: string;
  onBack?: () => void;
  onOpenParent?: () => void;
  centerSlot?: ReactNode;
}) {
  const { lang, setLang, t } = useI18n();
  const { theme, toggleTheme } = useTheme();

  return (
    <header
      className="no-print sticky top-0 z-20 flex items-center justify-between gap-2 px-4 py-2.5 border-b"
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-border)',
      }}
    >
      <div className="flex items-center gap-2 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t.app.back}
            className="min-h-12 min-w-12 rounded-2xl border flex items-center justify-center hover:opacity-80 transition cursor-pointer"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <h1 className="font-display text-xl sm:text-2xl font-bold truncate">{title}</h1>
      </div>

      {centerSlot && <div className="hidden sm:flex items-center gap-2">{centerSlot}</div>}

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setLang(lang === 'fr' ? 'nl' : 'fr')}
          aria-label={t.topBar.language}
          className="min-h-12 min-w-12 px-3 rounded-2xl border font-bold text-sm uppercase hover:opacity-80 transition cursor-pointer"
          style={{ borderColor: 'var(--color-border)' }}
        >
          {lang === 'fr' ? 'FR' : 'NL'}
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? t.topBar.lightMode : t.topBar.darkMode}
          className="min-h-12 min-w-12 rounded-2xl border flex items-center justify-center hover:opacity-80 transition cursor-pointer"
          style={{ borderColor: 'var(--color-border)' }}
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        {onOpenParent && (
          <button
            type="button"
            onClick={onOpenParent}
            aria-label={t.topBar.parent}
            className="min-h-12 min-w-12 px-3 rounded-2xl border flex items-center gap-1.5 font-semibold text-sm hover:opacity-80 transition cursor-pointer"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <Lock className="w-4 h-4" />
            <span className="hidden sm:inline">{t.topBar.parent}</span>
          </button>
        )}
      </div>
    </header>
  );
}
