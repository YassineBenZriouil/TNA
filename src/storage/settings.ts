import { chmodSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import type { Settings, ThemeName } from '../types/settings.js';
import { settingsPath, tnaHome } from './paths.js';
import { ensurePrivateDir, PRIVATE_DIR_MODE, PRIVATE_FILE_MODE } from './permissions.js';

export const THEME_NAMES: readonly ThemeName[] = ['dark', 'light', 'amber', 'green'];

export const DEFAULT_SETTINGS: Readonly<Settings> = { theme: 'dark' };

export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && (THEME_NAMES as readonly string[]).includes(value);
}

/** Current theme names plus the colour names TNA 1.x used, mapped to the closest current theme. */
const THEME_ALIASES: ReadonlyMap<string, ThemeName> = new Map<string, ThemeName>([
  ['dark', 'dark'],
  ['light', 'light'],
  ['amber', 'amber'],
  ['green', 'green'],
  // TNA 1.x themes.
  ['red', 'dark'],
  ['yellow', 'amber'],
  ['purple', 'dark'],
  ['cloud', 'light'],
  ['monokai', 'dark'],
]);

/**
 * Maps a theme name typed by the user (or stored by TNA 1.x) to a current ThemeName. Case-insensitive and
 * trimmed; returns undefined for anything unknown (including Object.prototype keys such as `constructor`).
 */
export function resolveThemeName(name: string): ThemeName | undefined {
  return THEME_ALIASES.get(name.trim().toLowerCase());
}

function readSettingsFile(dir: string): string | undefined {
  try {
    return readFileSync(settingsPath(dir), 'utf8');
  } catch {
    // Specified behaviour, not a swallowed error: a missing or unreadable settings.json (ENOENT, EACCES,
    // EISDIR...) means "use the defaults". Settings are cosmetic and must never stop TNA from starting.
    return undefined;
  }
}

/**
 * Reads settings.json from `dir` (default: TNA_HOME). Never throws: a missing, unreadable, malformed or
 * partial file falls back to DEFAULT_SETTINGS field by field. TNA 1.x theme names are mapped through
 * resolveThemeName.
 */
export function loadSettings(dir: string = tnaHome()): Settings {
  const raw = readSettingsFile(dir);
  if (raw === undefined) return { ...DEFAULT_SETTINGS };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Malformed JSON: defaults (see above). The file is left alone and replaced on the next save.
    return { ...DEFAULT_SETTINGS };
  }
  const settings: Settings = { ...DEFAULT_SETTINGS };
  if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) && 'theme' in parsed) {
    const { theme } = parsed;
    if (typeof theme === 'string') settings.theme = resolveThemeName(theme) ?? DEFAULT_SETTINGS.theme;
  }
  return settings;
}

/**
 * Writes settings.json into `dir` (default: TNA_HOME), creating the directory as 0700. The write is atomic:
 * a uniquely named 0600 temp file in the same directory is renamed over the target, so a crash never leaves
 * a half-written file. Errors propagate to the caller; a leftover temp file is removed.
 */
export function saveSettings(settings: Settings, dir: string = tnaHome()): void {
  ensurePrivateDir(dir);
  chmodSync(dir, PRIVATE_DIR_MODE);
  const target = settingsPath(dir);
  const temp = `${target}.${String(process.pid)}.${randomBytes(6).toString('hex')}.tmp`;
  const theme = isThemeName(settings.theme) ? settings.theme : DEFAULT_SETTINGS.theme;
  try {
    writeFileSync(temp, `${JSON.stringify({ theme }, null, 2)}\n`, { encoding: 'utf8', mode: PRIVATE_FILE_MODE, flag: 'wx' });
    chmodSync(temp, PRIVATE_FILE_MODE);
    renameSync(temp, target);
  } catch (error) {
    try {
      unlinkSync(temp);
    } catch {
      // The temp file was never created or is already gone; the original error is what matters.
    }
    throw error;
  }
}
