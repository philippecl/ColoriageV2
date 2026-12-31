import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../i18n';
import { ThemeProvider } from '../lib/theme';
import { GalleryPage } from '../pages/GalleryPage';
import type { Drawing, Kid } from '../types';

const kid: Kid = {
  id: 'eliott',
  name: 'Eliott',
  birthdate: '2021-12',
  preferred_characters: '',
  avatar_emoji: '🚀',
  accent_color: '#3B82F6',
  active: true,
  sort_order: 1,
};

const makeDrawing = (id: string): Drawing => ({
  id,
  drive_file_id: `f_${id}`,
  drive_url: '',
  min_age: 3,
  max_age: 10,
  character_fr: '',
  character_nl: '',
  subject_fr: `Sujet ${id}`,
  subject_nl: `Onderwerp ${id}`,
  orientation: 'portrait',
  width: 1000,
  height: 1400,
  source_url: '',
  source_type: 'upload',
  added_at: '2026-12-31T00:00:00Z',
  active: true,
});

function renderGallery(drawings: Drawing[], fetchImageFallback = vi.fn().mockResolvedValue(null)) {
  return render(
    <ThemeProvider>
      <I18nProvider defaultLang="fr">
        <GalleryPage
          kid={kid}
          drawings={drawings}
          cooldownMinutes={15}
          nowMs={Date.parse('2026-12-31T12:00:00Z')}
          onBack={() => {}}
          onOpenParent={() => {}}
          onSelectDrawing={() => {}}
          fetchImageFallback={fetchImageFallback}
        />
      </I18nProvider>
    </ThemeProvider>
  );
}

describe('GalleryPage', () => {
  it('renders 15 tiles when 20 drawings are eligible and supports Shuffle', async () => {
    const user = userEvent.setup();
    const twenty = Array.from({ length: 20 }, (_, i) => makeDrawing(`d${i}`));
    renderGallery(twenty);

    const grid = screen.getByTestId('gallery-grid');
    expect(grid.querySelectorAll('button')).toHaveLength(15);

    const shuffleButtons = screen.getAllByRole('button', { name: /autres dessins/i });
    await user.click(shuffleButtons[0]);
    expect(screen.getByTestId('gallery-grid').querySelectorAll('button')).toHaveLength(15);
  });

  it('shows small pool notice without duplicates when < 15 drawings', () => {
    const six = Array.from({ length: 6 }, (_, i) => makeDrawing(`s${i}`));
    renderGallery(six);
    expect(screen.getByTestId('gallery-grid').querySelectorAll('button')).toHaveLength(6);
    expect(screen.getByText(/petite sélection/i)).toBeInTheDocument();
  });

  it('shows empty state when 0 drawings are eligible', () => {
    renderGallery([]);
    expect(screen.getByText(/aucun coloriage pour le moment/i)).toBeInTheDocument();
  });

  it('calls fetchImageFallback on image error', async () => {
    const fallback = vi.fn().mockResolvedValue('data:image/png;base64,AAA');
    renderGallery([makeDrawing('x1')], fallback);
    const img = screen.getByRole('img', { name: /sujet x1/i });
    fireEvent.error(img);
    expect(fallback).toHaveBeenCalledWith('f_x1');
  });
});
