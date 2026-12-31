import { describe, it, expect } from 'vitest';
import { getEligibleDrawings, pickRandomBatch } from '../lib/selection';
import type { Drawing, Kid } from '../types';

const makeDrawing = (id: string, overrides: Partial<Drawing> = {}): Drawing => ({
  id,
  drive_file_id: `file_${id}`,
  drive_url: `https://drive.google.com/file/d/file_${id}/view`,
  min_age: 3,
  max_age: 8,
  character_fr: '',
  character_nl: '',
  subject_fr: 'Chat',
  subject_nl: 'Kat',
  orientation: 'portrait',
  width: 1000,
  height: 1400,
  source_url: '',
  source_type: 'upload',
  added_at: '2026-12-31T00:00:00Z',
  active: true,
  ...overrides,
});

const eliott: Kid = {
  id: 'eliott',
  name: 'Eliott',
  birthdate: '2021-12',
  preferred_characters: 'Pokemon, Pat Patrouille',
  avatar_emoji: '🚀',
  accent_color: '#3B82F6',
  active: true,
  sort_order: 2,
};

describe('getEligibleDrawings', () => {
  const now = new Date('2026-12-31T12:00:00Z'); // Eliott is 5

  it('filters by active, age range, and character (FR or NL) while keeping general drawings', () => {
    const drawings = [
      makeDrawing('inactive', { active: false }),
      makeDrawing('too_old', { min_age: 7, max_age: 10 }),
      makeDrawing('general'),
      makeDrawing('match_fr', { character_fr: 'Pokémon', character_nl: 'Pokemon' }),
      makeDrawing('match_nl', { character_fr: 'Autre', character_nl: "Pat' Patrouille" }),
      makeDrawing('other_char', { character_fr: 'Peppa', character_nl: 'Peppa' }),
    ];

    const ids = getEligibleDrawings(drawings, eliott, now).map((d) => d.id);
    expect(ids).toEqual(['general', 'match_fr', 'match_nl']);
  });

  it('respects explicit per-kid assigned_kids ("y" column) over age/characters', () => {
    const drawings = [
      makeDrawing('for_sasha_only', { assigned_kids: ['sasha'] }),
      makeDrawing('for_eliott', { min_age: 99, max_age: 99, assigned_kids: ['eliott'] }),
      makeDrawing('unassigned', { assigned_kids: [] }),
    ];

    const ids = getEligibleDrawings(drawings, eliott, now).map((d) => d.id);
    expect(ids).toEqual(['for_eliott', 'unassigned']);
  });
});

describe('pickRandomBatch', () => {
  it('handles empty and small pools without duplicates', () => {
    expect(pickRandomBatch([], 15)).toEqual([]);
    const seven = Array.from({ length: 7 }, (_, i) => makeDrawing(`d${i}`));
    const batch = pickRandomBatch(seven, 15, [], () => 0.42);
    expect(batch).toHaveLength(7);
    expect(new Set(batch.map((d) => d.id)).size).toBe(7);
  });

  it('prioritizes unseen drawings first when shuffling a pool > 15', () => {
    const twenty = Array.from({ length: 20 }, (_, i) => makeDrawing(`d${i}`));
    const previousIds = twenty.slice(0, 15).map((d) => d.id);
    const unseenIds = new Set(twenty.slice(15).map((d) => d.id));

    const batch = pickRandomBatch(twenty, 15, previousIds, () => 0.5);
    expect(batch).toHaveLength(15);
    const firstFiveIds = batch.slice(0, 5).map((d) => d.id);
    expect(firstFiveIds.every((id) => unseenIds.has(id))).toBe(true);
  });
});
