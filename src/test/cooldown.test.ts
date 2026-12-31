import { describe, it, expect } from 'vitest';
import { getCooldownStatus, formatRemaining } from '../lib/cooldown';

describe('getCooldownStatus', () => {
  const baseMs = Date.parse('2026-12-31T10:00:00Z');

  it('returns inactive for undefined, reset event, or 0 cooldown minutes', () => {
    expect(getCooldownStatus(undefined, 15, baseMs).active).toBe(false);
    expect(
      getCooldownStatus({ last_timestamp: '2026-12-31T10:00:00Z', event_type: 'reset' }, 15, baseMs)
        .active
    ).toBe(false);
    expect(
      getCooldownStatus({ last_timestamp: '2026-12-31T10:00:00Z', event_type: 'print' }, 0, baseMs)
        .active
    ).toBe(false);
  });

  it('stays active for a recent print even if the drawing was deleted', () => {
    const status = getCooldownStatus(
      { last_timestamp: '2026-12-31T09:50:00Z', event_type: 'print' },
      15,
      baseMs
    );
    expect(status.active).toBe(true);
    expect(status.remainingMs).toBe(5 * 60_000);
    expect(status.progressRatio).toBeCloseTo(5 / 15, 5);
  });

  it('clamps skewed device clocks safely within [0, totalMs]', () => {
    const status = getCooldownStatus(
      { last_timestamp: '2026-12-31T10:05:00Z', event_type: 'print' },
      15,
      baseMs
    );
    expect(status.active).toBe(true);
    expect(status.remainingMs).toBe(15 * 60_000);
    expect(status.progressRatio).toBe(1);
  });
});

describe('formatRemaining', () => {
  it('formats milliseconds as MM:SS and clamps negatives to 00:00', () => {
    expect(formatRemaining(65_000)).toBe('01:05');
    expect(formatRemaining(-500)).toBe('00:00');
  });
});
