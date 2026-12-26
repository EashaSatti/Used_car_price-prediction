import type { HistoryEntry } from '../types/api';

const HISTORY_KEY = 'gaarivalue_history_v1';
const THEME_KEY = 'gaarivalue_theme_v1';
const MAX_HISTORY_ITEMS = 100;

export type ThemeMode = 'light' | 'dark';

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is HistoryEntry => {
      if (!item || typeof item !== 'object') return false;
      const entry = item as Partial<HistoryEntry>;
      return (
        typeof entry.id === 'string' &&
        typeof entry.createdAt === 'string' &&
        Boolean(entry.input) &&
        Boolean(entry.result) &&
        typeof entry.result?.predicted_price === 'number'
      );
    });
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function loadTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
