import { useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useI18n } from '../../i18n';
import { computeAge } from '../../lib/age';
import { getCooldownStatus, formatRemaining } from '../../lib/cooldown';
import { getEligibleDrawings } from '../../lib/selection';
import type { CooldownEntry, Drawing, Kid } from '../../types';

export function ParentKidsTab({
  kids,
  drawings,
  cooldowns,
  cooldownMinutes,
  nowMs,
  onSaveKid,
  onResetCooldown,
}: {
  kids: Kid[];
  drawings: Drawing[];
  cooldowns: Record<string, CooldownEntry>;
  cooldownMinutes: number;
  nowMs: number;
  onSaveKid: (kid: Partial<Kid>) => Promise<void>;
  onResetCooldown: (kidId: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [drafts, setDrafts] = useState<Record<string, Kid>>({});
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  const getKid = (k: Kid) => drafts[k.id] ?? k;
  const updateDraft = (k: Kid, patch: Partial<Kid>) => {
    setDrafts((prev) => ({ ...prev, [k.id]: { ...getKid(k), ...patch } }));
  };

  return (
    <div className="space-y-4">
      {resetMsg && (
        <div className="rounded-xl bg-emerald-100 text-emerald-900 px-4 py-2 text-sm font-bold">
          {resetMsg}
        </div>
      )}

      {kids.map((kid) => {
        const current = getKid(kid);
        const age = computeAge(current.birthdate, new Date(nowMs));
        const pool = getEligibleDrawings(drawings, current, new Date(nowMs)).length;
        const cd = getCooldownStatus(cooldowns[kid.id], cooldownMinutes, nowMs);

        return (
          <div
            key={kid.id}
            className="rounded-2xl border p-4 space-y-3"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display text-xl font-bold">
                {current.avatar_emoji} {current.name} · {age} {t.kidPicker.yearsOld}
              </div>
              <div className="flex items-center gap-2 text-xs font-bold">
                <span>
                  {pool} {t.kidsTab.eligibleCount}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full ${
                    cd.active ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                  }`}
                >
                  {cd.active ? `${t.kidsTab.onCooldown} ${formatRemaining(cd.remainingMs)}` : t.kidsTab.ready}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs font-bold">
                {t.kidsTab.birthdate}
                <input
                  type="text"
                  value={current.birthdate}
                  onChange={(e) => updateDraft(kid, { birthdate: e.target.value })}
                  className="mt-1 w-full min-h-10 rounded-xl border px-3 text-sm"
                  style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
                />
              </label>
              <label className="text-xs font-bold">
                {t.kidsTab.characters}
                <input
                  type="text"
                  value={current.preferred_characters}
                  onChange={(e) => updateDraft(kid, { preferred_characters: e.target.value })}
                  className="mt-1 w-full min-h-10 rounded-xl border px-3 text-sm"
                  style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onSaveKid(current)}
                className="min-h-10 px-4 rounded-xl bg-blue-600 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{t.app.save}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onResetCooldown(kid.id);
                  setResetMsg(`${kid.name}: ${t.kidsTab.cooldownResetDone}`);
                }}
                className="min-h-10 px-4 rounded-xl border font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t.kidsTab.resetCooldown}</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
