import { homedir } from 'node:os';
import { join } from 'node:path';

/** The TNA data directory. Resolved on every call so TNA_HOME can change at runtime (tests). */
export function tnaHome(): string {
  return process.env.TNA_HOME ?? join(homedir(), '.tna');
}

export function defaultDbPath(): string {
  return join(tnaHome(), 'notes.db');
}

export function settingsPath(dir: string = tnaHome()): string {
  return join(dir, 'settings.json');
}
