import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';

describe('smoke', () => {
  it('renders App root without crashing', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /connexion au serveur/i })).toBeInTheDocument();
  });
});
