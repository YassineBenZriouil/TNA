import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { NoteStore } from '../types/note.js';
import { defaultDbPath } from './paths.js';
import { openSqliteStore } from './sqlite.js';

export { createMemoryStore } from './memory.js';
export { DEFAULT_SETTINGS, isThemeName, loadSettings, saveSettings, THEME_NAMES } from './settings.js';
export { defaultDbPath, tnaHome } from './paths.js';

export interface OpenNoteStoreOptions {
  /** Database file. Default: $TNA_HOME/notes.db (TNA_HOME defaults to ~/.tna). ':memory:' is allowed. */
  path?: string | undefined;
}

/** Opens the SQLite note store, creating its directory and migrating legacy schemas. */
export function openNoteStore(options: OpenNoteStoreOptions = {}): NoteStore {
  const path = options.path ?? defaultDbPath();
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  return openSqliteStore(path);
}
