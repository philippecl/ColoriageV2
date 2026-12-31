import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../i18n';
import { ThemeProvider } from '../lib/theme';
import { TopBar } from '../components/TopBar';
import { OfflineBanner } from '../components/OfflineBanner';
import { CooldownRing } from '../components/CooldownRing';
import { PinModal } from '../components/PinModal';

function wrap(ui: React.ReactNode) {
  return (
    <ThemeProvider>
      <I18nProvider defaultLang="fr">{ui}</I18nProvider>
    </ThemeProvider>
  );
}

describe('Shared shell components', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  it('TopBar toggles FR/NL language label', async () => {
    const user = userEvent.setup();
    render(wrap(<TopBar title="Coloriages" onOpenParent={() => {}} />));
    expect(screen.getByText('Parents')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /langue/i }));
    expect(screen.getByText('Ouders')).toBeInTheDocument();
  });

  it('OfflineBanner shows only when offline', () => {
    const { rerender } = render(wrap(<OfflineBanner isOffline={false} />));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    rerender(wrap(<OfflineBanner isOffline={true} />));
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('CooldownRing renders formatted MM:SS countdown', () => {
    render(<CooldownRing remainingMs={125_000} totalMs={300_000} />);
    expect(screen.getByText('02:05')).toBeInTheDocument();
  });

  it('PinModal enters digits and shows lockout message', async () => {
    const user = userEvent.setup();
    const onVerify = vi.fn().mockResolvedValue({
      ok: false,
      code: 'LOCKED_OUT',
      retryAfterSeconds: 900,
    });
    render(wrap(<PinModal open={true} title="PIN" onClose={() => {}} onVerify={onVerify} />));

    for (const d of ['1', '2', '3', '4']) {
      await user.click(screen.getByRole('button', { name: d }));
    }
    await user.click(screen.getByRole('button', { name: /valider/i }));

    expect(onVerify).toHaveBeenCalledWith('1234');
    expect(await screen.findByRole('alert')).toHaveTextContent(/15/);
  });
});
