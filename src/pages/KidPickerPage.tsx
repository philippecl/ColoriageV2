import { CheckCircle2, Sparkles } from 'lucide-react';
import { TopBar } from '../components/TopBar';
import { CooldownRing } from '../components/CooldownRing';
import { useI18n } from '../i18n';
import { computeAge } from '../lib/age';
import { getCooldownStatus } from '../lib/cooldown';
import type { CooldownEntry, Kid } from '../types';

export function KidPickerPage({
  kids,
  cooldowns,
  cooldownMinutes,
  nowMs,
  activeDrawingCount,
  onSelectKid,
  onOpenParent,
}: {
  kids: Kid[];
  cooldowns: Record<string, CooldownEntry>;
  cooldownMinutes: number;
  nowMs: number;
  activeDrawingCount: number;
  onSelectKid: (kidId: string) => void;
  onOpenParent: () => void;
}) {
  const { t } = useI18n();
  const visibleKids = kids
    .filter((k) => k.active)
    .sort((a, b) => a.sort_order - b.sort_order);
  const nowDate = new Date(nowMs);

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar title={t.app.title} onOpenParent={onOpenParent} />

      <main className="flex-1 flex flex-col items-center justify-center p-6 max-w-6xl mx-auto w-full">
        <h2 className="font-display text-3xl sm:text-4xl font-bold text-center mb-8">
          {t.kidPicker.title}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 w-full justify-items-center">
          {visibleKids.map((kid) => {
            const age = computeAge(kid.birthdate, nowDate);
            const cd = getCooldownStatus(cooldowns[kid.id], cooldownMinutes, nowMs);

            return (
              <button
                key={kid.id}
                type="button"
                onClick={() => onSelectKid(kid.id)}
                className="w-full max-w-[300px] min-h-[240px] min-w-[220px] rounded-3xl border-2 p-6 flex flex-col items-center justify-between gap-4 shadow-sm hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: kid.accent_color || 'var(--color-border)',
                }}
              >
                <div
                  className="w-24 h-24 rounded-full flex items-center justify-center text-5xl"
                  style={{ backgroundColor: `${kid.accent_color}22` }}
                >
                  <span role="img" aria-label={kid.name}>
                    {kid.avatar_emoji}
                  </span>
                </div>

                <div className="text-center">
                  <div className="font-display text-3xl font-bold">{kid.name}</div>
                  <div className="text-base font-semibold" style={{ color: 'var(--color-muted)' }}>
                    {age} {t.kidPicker.yearsOld}
                  </div>
                </div>

                {cd.active ? (
                  <div className="flex items-center gap-2 text-amber-600 font-bold text-sm">
                    <CooldownRing remainingMs={cd.remainingMs} totalMs={cd.totalMs} size={48} />
                    <span>{t.kidPicker.wait}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t.kidPicker.ready}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {activeDrawingCount === 0 && (
          <div
            className="mt-8 rounded-2xl border px-5 py-3 flex flex-wrap items-center justify-center gap-3 text-sm"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
            }}
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>{t.kidPicker.emptyLibrary}</span>
            <button
              type="button"
              onClick={onOpenParent}
              className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold text-xs cursor-pointer"
            >
              {t.kidPicker.openParent}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
