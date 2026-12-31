import { describe, it, expect } from 'vitest';
import { computeAge } from '../lib/age';

describe('computeAge', () => {
  it('computes age accurately around birth month boundary', () => {
    expect(computeAge('2021-12', new Date('2026-11-30T12:00:00Z'))).toBe(4);
    expect(computeAge('2021-12', new Date('2026-12-01T12:00:00Z'))).toBe(5);
  });

  it('computes ages for Sasha, Eliott, and Stijn on 2026-12-31', () => {
    const today = new Date('2026-12-31T12:00:00Z');
    expect(computeAge('2018-07', today)).toBe(8);
    expect(computeAge('2021-12', today)).toBe(5);
    expect(computeAge('2023-12', today)).toBe(3);
  });

  it('clamps future or malformed birthdates to 0', () => {
    expect(computeAge('2030-01', new Date('2026-12-31T12:00:00Z'))).toBe(0);
    expect(computeAge('invalid', new Date('2026-12-31T12:00:00Z'))).toBe(0);
    expect(computeAge('', new Date('2026-12-31T12:00:00Z'))).toBe(0);
  });
});
