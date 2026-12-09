import { dirname } from 'node:path';
import type { NoteStore } from '../types/note.js';
import { defaultDbPath } from './paths.js';
import { ensurePrivateDir, ensurePrivateFile, isTnaHome } from './permissions.js';
import { openSqliteStore } from './sqlite.js';

export { createMemoryStore } from './memory.js';
export {
  DEFAULT_SETTINGS,
  isThemeName,
  loadSettings,
  resolveThemeName,
  saveSettings,
  THEME_NAMES,
} from './settings.js';
export { defaultDbPath, tnaHome } from './paths.js';
export {
  NoteStoreOpenError,
  NoteValidationError,
  StoreClosedError,
  UnsupportedSchemaVersionError,
  type NoteField,
  type NoteValidationCode,
} from './errors.js';
export { MAX_CONTENT_LENGTH, MAX_TITLE_LENGTH } from './validate.js';
export { BUSY_TIMEOUT_MS, SCHEMA_VERSION } from './sqlite.js';
export { PRIVATE_DIR_MODE, PRIVATE_FILE_MODE } from './permissions.js';

export interface OpenNoteStoreOptions {
  /** Database file. Default: $TNA_HOME/notes.db (TNA_HOME defaults to ~/.tna). ':memory:' is allowed. */
  path?: string | undefined;
}

/**
 * Opens the SQLite note store, creating its directory (0700) and file (0600) and migrating legacy schemas.
 * Throws UnsupportedSchemaVersionError for a database from a newer TNA and NoteStoreOpenError when the
 * file cannot be opened or migrated. Never writes to stdout/stderr.
 */
export function openNoteStore(options: OpenNoteStoreOptions = {}): NoteStore {
  const path = options.path ?? defaultDbPath();
  if (path !== ':memory:') {
    const dir = dirname(path);
    ensurePrivateDir(dir);
    ensurePrivateFile(path, isTnaHome(dir));
  }
  return openSqliteStore(path);
}
