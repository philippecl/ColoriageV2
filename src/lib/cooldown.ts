import type { CooldownEntry } from '../types';

export interface CooldownStatus {
  active: boolean;
  remainingMs: number;
  totalMs: number;
  progressRatio: number; // 0 (ready) to 1 (just printed)
}

export function getCooldownStatus(
  entry: CooldownEntry | undefined,
  cooldownMinutes: number,
  nowMs: number
): CooldownStatus {
  const totalMs = Math.max(0, cooldownMinutes) * 60_000;
  if (!entry || entry.event_type === 'reset' || totalMs === 0) {
    return { active: false, remainingMs: 0, totalMs, progressRatio: 0 };
  }

  const lastMs = Date.parse(entry.last_timestamp);
  if (Number.isNaN(lastMs)) {
    return { active: false, remainingMs: 0, totalMs, progressRatio: 0 };
  }

  // Clamp elapsed to >= 0 so skewed device clocks never produce remainingMs > totalMs
  const elapsedMs = Math.max(0, nowMs - lastMs);
  const remainingMs = Math.max(0, totalMs - elapsedMs);

  if (remainingMs <= 0) {
    return { active: false, remainingMs: 0, totalMs, progressRatio: 0 };
  }

  const progressRatio = Math.min(1, Math.max(0, remainingMs / totalMs));
  return { active: true, remainingMs, totalMs, progressRatio };
}

export function formatRemaining(ms: number): string {
  const clamped = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
