import { describe, it, expect } from 'vitest';
import {
  normalizeTag,
  parsePreferredCharacters,
  formatPreferredCharacters,
} from '../lib/normalize';

describe('normalizeTag', () => {
  it('strips accents, apostrophes, and punctuation', () => {
    expect(normalizeTag("Pat' Patrouille")).toBe('pat patrouille');
    expect(normalizeTag('Pokémon!')).toBe('pokemon');
    expect(normalizeTag('  Héllo—World  ')).toBe('hello world');
  });

  it('handles empty strings', () => {
    expect(normalizeTag('')).toBe('');
  });
});

describe('preferred characters helpers', () => {
  it('deduplicates case- and accent-insensitively', () => {
    expect(parsePreferredCharacters('Pokemon, pokémon, Bluey, , PAW Patrol')).toEqual([
      'Pokemon',
      'Bluey',
      'PAW Patrol',
    ]);
  });

  it('formats list back to comma-separated string', () => {
    expect(formatPreferredCharacters(['Pokemon', ' Bluey ', ''])).toBe('Pokemon, Bluey');
  });
});
