import type { BootstrapData, Lang, ThemeMode } from '../types';

const KEYS = {
  apiUrl: 'kids_coloring_api_url',
  lang: 'kids_coloring_lang',
  theme: 'kids_coloring_theme',
  printCrisp: 'kids_coloring_print_crisp',
  bootstrap: 'kids_coloring_bootstrap_cache',
} as const;

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function getApiUrl(): string {
  const stored = safeGet(KEYS.apiUrl);
  if (stored && stored.trim()) return stored.trim();
  const envUrl = import.meta.env.VITE_APPS_SCRIPT_URL;
  if (typeof envUrl === 'string' && envUrl.trim()) return envUrl.trim();
  return '';
}

export function setApiUrl(url: string): void {
  safeSet(KEYS.apiUrl, url.trim());
}

export function getStoredLang(): Lang | null {
  const v = safeGet(KEYS.lang);
  return v === 'fr' || v === 'nl' ? v : null;
}

export function setStoredLang(lang: Lang): void {
  safeSet(KEYS.lang, lang);
}

export function getStoredTheme(): ThemeMode | null {
  const v = safeGet(KEYS.theme);
  return v === 'light' || v === 'dark' ? v : null;
}

export function setStoredTheme(theme: ThemeMode): void {
  safeSet(KEYS.theme, theme);
}

export function getPrintCrisp(): boolean {
  return safeGet(KEYS.printCrisp) === 'true';
}

export function setPrintCrisp(v: boolean): void {
  safeSet(KEYS.printCrisp, v ? 'true' : 'false');
}

export function getBootstrapCache(): BootstrapData | null {
  const raw = safeGet(KEYS.bootstrap);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as BootstrapData;
  } catch {
    return null;
  }
}

export function setBootstrapCache(data: BootstrapData): void {
  try {
    safeSet(KEYS.bootstrap, JSON.stringify(data));
  } catch {
    // ignore
  }
}
