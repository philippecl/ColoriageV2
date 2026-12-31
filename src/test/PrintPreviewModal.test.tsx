import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../i18n';
import { ThemeProvider } from '../lib/theme';
import { PrintPreviewModal } from '../components/PrintPreviewModal';
import { PrintSheet } from '../components/PrintSheet';
import type { Drawing, Kid } from '../types';

const kid: Kid = {
  id: 'sasha',
  name: 'Sasha',
  birthdate: '2018-07',
  preferred_characters: '',
  avatar_emoji: '🦊',
  accent_color: '#F97316',
  active: true,
  sort_order: 1,
};

const drawing: Drawing = {
  id: 'd1',
  drive_file_id: 'f1',
  drive_url: '',
  min_age: 3,
  max_age: 10,
  character_fr: 'Pikachu',
  character_nl: 'Pikachu',
  subject_fr: 'Sourire',
  subject_nl: 'Glimlach',
  orientation: 'landscape',
  width: 1600,
  height: 1100,
  source_url: '',
  source_type: 'upload',
  added_at: '2026-12-31T00:00:00Z',
  active: true,
};

describe('PrintSheet & PrintPreviewModal', () => {
  it('PrintSheet injects landscape @page rule', () => {
    const { container } = render(
      <PrintSheet imageSrc="data:image/png;base64,AAA" orientation="landscape" crisp={true} />
    );
    expect(container.querySelector('style')?.textContent).toContain('size: A4 landscape');
    expect(screen.getByTestId('print-sheet')).toHaveClass('is-crisp');
  });

  it('shows cooldown ring and supports Parent Override PIN flow', async () => {
    const user = userEvent.setup();
    const onRequestPrint = vi.fn().mockResolvedValue(undefined);
    const onVerifyOverridePin = vi.fn().mockResolvedValue({ ok: true });

    render(
      <ThemeProvider>
        <I18nProvider defaultLang="fr">
          <PrintPreviewModal
            drawing={drawing}
            kid={kid}
            cooldownEntry={{ last_timestamp: '2026-12-31T11:55:00Z', event_type: 'print' }}
            cooldownMinutes={15}
            nowMs={Date.parse('2026-12-31T12:00:00Z')}
            isOffline={false}
            printerSetupDone={false}
            printerNote=""
            onClose={() => {}}
            onRequestPrint={onRequestPrint}
            onVerifyOverridePin={onVerifyOverridePin}
            onConfirmPrinterSetup={vi.fn().mockResolvedValue(undefined)}
            fetchImageFallback={vi.fn().mockResolvedValue(null)}
          />
        </I18nProvider>
      </ThemeProvider>
    );

    expect(screen.getByText(/configuration airprint/i)).toBeInTheDocument();
    expect(screen.getByText('10:00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /débloquer/i }));
    for (const d of ['1', '2', '3', '4']) {
      await user.click(screen.getByRole('button', { name: d }));
    }
    await user.click(screen.getByRole('button', { name: /valider/i }));

    expect(onVerifyOverridePin).toHaveBeenCalledWith('1234');
    expect(onRequestPrint).toHaveBeenCalledWith(
      expect.objectContaining({ drawing, overridePin: '1234' })
    );
  });

  it('disables print button when offline', () => {
    render(
      <ThemeProvider>
        <I18nProvider defaultLang="fr">
          <PrintPreviewModal
            drawing={drawing}
            kid={kid}
            cooldownMinutes={15}
            nowMs={Date.parse('2026-12-31T12:00:00Z')}
            isOffline={true}
            printerSetupDone={true}
            printerNote=""
            onClose={() => {}}
            onRequestPrint={vi.fn()}
            onVerifyOverridePin={vi.fn()}
            onConfirmPrinterSetup={vi.fn()}
            fetchImageFallback={vi.fn().mockResolvedValue(null)}
          />
        </I18nProvider>
      </ThemeProvider>
    );

    expect(screen.getByRole('button', { name: /hors ligne/i })).toBeDisabled();
  });
});
