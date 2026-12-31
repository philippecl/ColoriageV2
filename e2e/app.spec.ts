import { test, expect } from '@playwright/test';

const API_URL = 'https://script.google.com/macros/s/e2e-mock/exec';

const fixture = {
  ok: true,
  data: {
    kids: [
      {
        id: 'sasha',
        name: 'Sasha',
        birthdate: '2018-07',
        preferred_characters: '',
        avatar_emoji: '🦊',
        accent_color: '#F97316',
        active: true,
        sort_order: 1,
      },
      {
        id: 'eliott',
        name: 'Eliott',
        birthdate: '2021-12',
        preferred_characters: '',
        avatar_emoji: '🚀',
        accent_color: '#3B82F6',
        active: true,
        sort_order: 2,
      },
      {
        id: 'stijn',
        name: 'Stijn',
        birthdate: '2023-12',
        preferred_characters: '',
        avatar_emoji: '🐻',
        accent_color: '#10B981',
        active: true,
        sort_order: 3,
      },
    ],
    drawings: Array.from({ length: 20 }, (_, i) => ({
      id: `drw_${i}`,
      drive_file_id: `file_${i}`,
      drive_url: '',
      min_age: 1,
      max_age: 12,
      character_fr: '',
      character_nl: '',
      subject_fr: `Dessin ${i}`,
      subject_nl: `Tekening ${i}`,
      orientation: i % 2 === 0 ? 'portrait' : 'landscape',
      width: 1000,
      height: 1200,
      source_url: '',
      source_type: 'upload',
      added_at: '2026-12-31T00:00:00Z',
      active: true,
    })),
    cooldowns: {},
    settings: {
      cooldown_minutes: 15,
      default_language: 'fr',
      printer_setup_done: true,
      printer_note: '',
    },
    server_time: '2026-12-31T12:00:00Z',
  },
};

test.beforeEach(async ({ page }) => {
  await page.route(`${API_URL}**`, (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify(fixture) })
  );
  await page.addInitScript((url) => {
    localStorage.setItem('kids_coloring_api_url', url);
  }, API_URL);
});

test('iPad landscape renders 15 tiles and FR/NL persists across reload', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/#/');

  await expect(page.getByText('Sasha')).toBeVisible();
  await page.getByRole('button', { name: /langue/i }).click();
  await expect(page.getByText('Ouders')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Ouders')).toBeVisible();

  await page.getByRole('button', { name: /eliott/i }).click();
  await expect(page.getByTestId('gallery-grid').locator('button')).toHaveCount(15);
});
