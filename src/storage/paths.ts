import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * The TNA data directory: $TNA_HOME, or ~/.tna when it is unset or blank. Resolved on every call so
 * TNA_HOME can change at runtime (tests).
 */
export function tnaHome(): string {
  const fromEnv = process.env.TNA_HOME;
  return fromEnv !== undefined && fromEnv.trim() !== '' ? fromEnv : join(homedir(), '.tna');
}

export function defaultDbPath(): string {
  return join(tnaHome(), 'notes.db');
}

export function settingsPath(dir: string = tnaHome()): string {
  return join(dir, 'settings.json');
}
