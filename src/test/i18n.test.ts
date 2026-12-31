import { describe, it, expect } from 'vitest';
import { fr } from '../i18n/fr';
import { nl } from '../i18n/nl';

function collectLeafEntries(obj: unknown, prefix = ''): Array<[string, unknown]> {
  const entries: Array<[string, unknown]> = [];
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${k}` : k;
      entries.push(...collectLeafEntries(v, path));
    }
  } else {
    entries.push([prefix, obj]);
  }
  return entries;
}

describe('i18n parity', () => {
  it('has identical keys in fr and nl with non-empty values', () => {
    const frEntries = collectLeafEntries(fr);
    const nlEntries = collectLeafEntries(nl);

    const frKeys = frEntries.map(([k]) => k).sort();
    const nlKeys = nlEntries.map(([k]) => k).sort();
    expect(nlKeys).toEqual(frKeys);

    for (const [k, v] of [...frEntries, ...nlEntries]) {
      if (typeof v === 'string') {
        expect(v.trim().length, `Empty translation for ${k}`).toBeGreaterThan(0);
      } else if (Array.isArray(v)) {
        expect(v.length, `Empty array for ${k}`).toBeGreaterThan(0);
      }
    }
  });
});
