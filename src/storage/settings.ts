import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import type { Settings, ThemeName } from '../types/settings.js';
import { settingsPath, tnaHome } from './paths.js';

export const THEME_NAMES: readonly ThemeName[] = ['dark', 'light', 'amber', 'green'];

export const DEFAULT_SETTINGS: Readonly<Settings> = { theme: 'dark' };

export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && (THEME_NAMES as readonly string[]).includes(value);
}

/** Reads settings.json from `dir` (default: TNA_HOME). Missing or invalid files yield the defaults. */
export function loadSettings(dir: string = tnaHome()): Settings {
  let raw: string;
  try {
    raw = readFileSync(settingsPath(dir), 'utf8');
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && 'theme' in parsed && isThemeName(parsed.theme)) {
      return { theme: parsed.theme };
    }
  } catch {
    // Fall through to defaults on malformed JSON.
  }
  return { ...DEFAULT_SETTINGS };
}

/** Writes settings.json into `dir` (default: TNA_HOME), creating the directory. Write is atomic (temp + rename). */
export function saveSettings(settings: Settings, dir: string = tnaHome()): void {
  mkdirSync(dir, { recursive: true });
  const target = settingsPath(dir);
  const temp = `${target}.${String(process.pid)}.tmp`;
  writeFileSync(temp, `${JSON.stringify({ theme: settings.theme }, null, 2)}\n`, 'utf8');
  renameSync(temp, target);
}
