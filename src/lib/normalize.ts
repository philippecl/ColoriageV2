/**
 * Case-insensitive, accent-insensitive tag normalization.
 * Strips diacritics (NFD), replaces apostrophes/punctuation with spaces,
 * collapses whitespace, and trims.
 */
export function normalizeTag(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function parsePreferredCharacters(raw: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const norm = normalizeTag(trimmed);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(trimmed);
  }
  return out;
}

export function formatPreferredCharacters(list: string[]): string {
  return list
    .map((s) => s.trim())
    .filter(Boolean)
    .join(', ');
}
