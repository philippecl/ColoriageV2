import { describe, it, expect, beforeEach } from 'vitest';
import { getApiUrl, setApiUrl, getBootstrapCache } from '../lib/cache';

describe('cache helpers', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns stored API URL when set', () => {
    expect(getApiUrl()).toBe('');
    setApiUrl('https://script.google.com/macros/s/abc/exec');
    expect(getApiUrl()).toBe('https://script.google.com/macros/s/abc/exec');
  });

  it('returns null safely on corrupt bootstrap JSON', () => {
    localStorage.setItem('kids_coloring_bootstrap_cache', '{not-json');
    expect(getBootstrapCache()).toBeNull();
  });
});
