import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../i18n';
import { ThemeProvider } from '../lib/theme';
import { KidPickerPage } from '../pages/KidPickerPage';
import type { Kid } from '../types';

const kids: Kid[] = [
  {
    id: 'sasha',
    name: 'Sasha',
    birthdate: '2018-07',
    preferred_characters: 'Pokemon',
    avatar_emoji: '🦊',
    accent_color: '#F97316',
    active: true,
    sort_order: 1,
  },
  {
    id: 'eliott',
    name: 'Eliott',
    birthdate: '2021-12',
    preferred_characters: 'Dinosaure',
    avatar_emoji: '🚀',
    accent_color: '#3B82F6',
    active: true,
    sort_order: 2,
  },
  {
    id: 'hidden',
    name: 'Hidden',
    birthdate: '2020-01',
    preferred_characters: '',
    avatar_emoji: '❓',
    accent_color: '#000000',
    active: false,
    sort_order: 3,
  },
];

describe('KidPickerPage', () => {
  it('renders active kids with ages, cooldown badge, and handles selection', async () => {
    const user = userEvent.setup();
    const onSelectKid = vi.fn();
    const nowMs = Date.parse('2026-12-31T12:00:00Z');

    render(
      <ThemeProvider>
        <I18nProvider defaultLang="fr">
          <KidPickerPage
            kids={kids}
            cooldowns={{
              sasha: { last_timestamp: '2026-12-31T11:55:00Z', event_type: 'print' },
            }}
            cooldownMinutes={15}
            nowMs={nowMs}
            activeDrawingCount={0}
            onSelectKid={onSelectKid}
            onOpenParent={() => {}}
          />
        </I18nProvider>
      </ThemeProvider>
    );

    expect(screen.getByText('Sasha')).toBeInTheDocument();
    expect(screen.getByText('8 ans')).toBeInTheDocument();
    expect(screen.getByText('10:00')).toBeInTheDocument();
    expect(screen.getByText('Eliott')).toBeInTheDocument();
    expect(screen.getByText('5 ans')).toBeInTheDocument();
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument();
    expect(screen.getByText(/aucun coloriage actif/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /eliott/i }));
    expect(onSelectKid).toHaveBeenCalledWith('eliott');
  });
});
