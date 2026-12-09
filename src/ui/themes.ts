import { phosphorAmber, phosphorGreen, ybzDark, ybzLight, type Theme } from '@ybz/y-tui';
import { resolveThemeName as resolveStoredThemeName, THEME_NAMES } from '../storage/index.js';
import type { ThemeName } from '../types/settings.js';

/** TNA theme names mapped onto Y-TUI themes. Dark and Light are YBZ; Amber and Green are opt-in phosphor. */
export const THEMES: Readonly<Record<ThemeName, Theme>> = {
  dark: ybzDark,
  light: ybzLight,
  amber: phosphorAmber,
  green: phosphorGreen,
};

/** `t` cycles in this order. */
export function nextTheme(name: ThemeName): ThemeName {
  const i = THEME_NAMES.indexOf(name);
  return THEME_NAMES[(i + 1) % THEME_NAMES.length] ?? 'dark';
}

/**
 * Resolves the name typed after `:theme` / `:ytui set theme`: case-insensitive, and TNA 1.x
 * theme names map through storage's alias table. Unknown names give undefined.
 */
export function resolveThemeName(raw: string): ThemeName | undefined {
  return resolveStoredThemeName(raw);
}
