import type { ThemeId } from '@/types/portfolio';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  description: string;
  premium: boolean; // Pro-only
  previewBg: string;
  previewAccent: string;
}

// Everything is free: all themes, custom domains, and PDF export are unlocked.
export const THEMES: ThemeMeta[] = [
  { id: 'bento-grid', name: 'Bento Grid', description: 'Modern asymmetric grid, great for visual storytelling.', premium: false, previewBg: '#0b0b0f', previewAccent: '#6366f1' },
  { id: 'minimal-dark', name: 'Minimal Dark', description: 'Clean dark canvas, content-first, subtle motion.', premium: false, previewBg: '#0a0a0a', previewAccent: '#e5e7eb' },
  { id: 'terminal-hacker', name: 'Terminal Hacker', description: 'Monospace CLI aesthetic with live stats.', premium: false, previewBg: '#000000', previewAccent: '#22c55e' },
  { id: 'editorial-light', name: 'Editorial Light', description: 'Typographic light layout for freelancers.', premium: false, previewBg: '#fafaf9', previewAccent: '#111827' },
];

export const THEME_IDS = THEMES.map((t) => t.id) as ThemeId[];

export function getTheme(id: string | null | undefined): ThemeMeta {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function isPremiumTheme(id: ThemeId): boolean {
  return getTheme(id).premium;
}

/** Everything is free — all themes are available to every account. */
export function canUseTheme(_id: ThemeId, _isPro?: boolean): boolean {
  return true;
}

export function premiumThemeIds(): ThemeId[] {
  return THEMES.filter((t) => t.premium).map((t) => t.id);
}
