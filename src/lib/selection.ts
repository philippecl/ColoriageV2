import type { Drawing, Kid } from '../types';
import { computeAge } from './age';
import { normalizeTag, parsePreferredCharacters } from './normalize';

export function getEligibleDrawings(
  drawings: Drawing[],
  kid: Kid,
  now: Date = new Date()
): Drawing[] {
  const age = computeAge(kid.birthdate, now);
  const preferredNorm = new Set(
    parsePreferredCharacters(kid.preferred_characters).map(normalizeTag)
  );

  return drawings.filter((d) => {
    if (!d.active) return false;

    // Explicit per-kid column assignment ('y' in the Drawings sheet):
    // When at least one kid is marked 'y', show ONLY for those marked kid(s).
    if (d.assigned_kids && d.assigned_kids.length > 0) {
      return d.assigned_kids.some(
        (k) => normalizeTag(k) === normalizeTag(kid.id) || normalizeTag(k) === normalizeTag(kid.name)
      );
    }

    if (d.min_age > age || d.max_age < age) return false;

    const charFr = normalizeTag(d.character_fr);
    const charNl = normalizeTag(d.character_nl);

    // Empty characters = general age-appropriate drawing
    if (!charFr && !charNl) return true;

    // If kid has no preferred characters configured, show all age-appropriate drawings
    if (preferredNorm.size === 0) return true;

    return (charFr !== '' && preferredNorm.has(charFr)) || (charNl !== '' && preferredNorm.has(charNl));
  });
}

function fisherYatesShuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Picks up to `count` unique drawings. When `eligible.length > count`,
 * prioritizes items NOT in `previousIds` first.
 */
export function pickRandomBatch(
  eligible: Drawing[],
  count: number = 15,
  previousIds: string[] = [],
  rng: () => number = Math.random
): Drawing[] {
  if (eligible.length === 0 || count <= 0) return [];
  if (eligible.length <= count) return fisherYatesShuffle(eligible, rng);

  const prevSet = new Set(previousIds);
  const unseen = eligible.filter((d) => !prevSet.has(d.id));
  const seen = eligible.filter((d) => prevSet.has(d.id));

  const shuffledUnseen = fisherYatesShuffle(unseen, rng);
  if (shuffledUnseen.length >= count) {
    return shuffledUnseen.slice(0, count);
  }

  const needed = count - shuffledUnseen.length;
  const shuffledSeen = fisherYatesShuffle(seen, rng);
  return [...shuffledUnseen, ...shuffledSeen.slice(0, needed)];
}
