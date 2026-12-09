import type { DatabaseSync, SQLOutputValue, StatementSync } from 'node:sqlite';
import type { Note, NoteInput, NoteStore } from '../types/note.js';
import { NoteStoreOpenError, UnsupportedSchemaVersionError } from './errors.js';
import { matchesQuery } from './search.js';
import { loadSqlite } from './sqlite-loader.js';
import { assertNoteId, createOpenGuard, normalizeNoteInput } from './validate.js';

/**
 * Schema version stored in PRAGMA user_version.
 * - 0: unversioned. Either an empty database, a legacy table from TNA 1.x (`body NOT NULL`, optional
 *   `title`, `DATETIME` timestamps), or a TNA 2.0.0 table created before versioning existed.
 * - 1: `notes(id, title, content, created_at, updated_at)`; legacy tables keep their `body` column.
 */
export const SCHEMA_VERSION = 1;

/** How long a connection waits for another TNA process's lock before failing with SQLITE_BUSY. */
export const BUSY_TIMEOUT_MS = 5000;

const CREATE_NOTES = `CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`;

const ISO_NOW_SQL = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

interface SchemaInfo {
  /** Legacy (v1.x) tables have a `body TEXT NOT NULL` column that must keep being written. */
  hasBody: boolean;
}

function userVersion(db: DatabaseSync): number {
  const row = db.prepare('PRAGMA user_version').get();
  return Number(row?.user_version ?? 0);
}

function noteColumns(db: DatabaseSync): Set<string> {
  return new Set(
    db
      .prepare('PRAGMA table_info(notes)')
      .all()
      .map((row) => String(row.name)),
  );
}

/** Version 0 -> 1. Adds missing columns and fills them from legacy data; never drops a column or a row. */
function migrateToV1(db: DatabaseSync, columns: Set<string>): void {
  if (columns.size === 0) {
    db.exec(CREATE_NOTES);
    return;
  }
  if (!columns.has('title')) db.exec(`ALTER TABLE notes ADD COLUMN title TEXT NOT NULL DEFAULT ''`);
  if (!columns.has('content')) db.exec(`ALTER TABLE notes ADD COLUMN content TEXT NOT NULL DEFAULT ''`);
  if (!columns.has('created_at')) db.exec(`ALTER TABLE notes ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`);
  if (!columns.has('updated_at')) db.exec(`ALTER TABLE notes ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''`);
  if (columns.has('body')) {
    // Only fills content that is missing: an existing non-empty `content` always wins over `body`.
    db.exec(`UPDATE notes SET content = body WHERE (content IS NULL OR content = '') AND body IS NOT NULL`);
  }
  db.exec(`UPDATE notes SET title = '' WHERE title IS NULL`);
  db.exec(`UPDATE notes SET content = '' WHERE content IS NULL`);
  db.exec(`UPDATE notes
    SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', created_at)
    WHERE created_at IS NOT NULL AND created_at <> '' AND created_at NOT LIKE '%T%'
      AND strftime('%Y-%m-%dT%H:%M:%fZ', created_at) IS NOT NULL`);
  db.exec(`UPDATE notes SET created_at = ${ISO_NOW_SQL} WHERE created_at IS NULL OR created_at = ''`);
  db.exec(`UPDATE notes SET updated_at = created_at WHERE updated_at IS NULL OR updated_at = ''`);
}

/**
 * Brings the database to SCHEMA_VERSION inside one IMMEDIATE transaction (so two TNA processes opening a
 * legacy file at once cannot both migrate it), then stamps PRAGMA user_version in the same transaction.
 * Idempotent: a database already at SCHEMA_VERSION is not modified. Never drops data.
 * Throws UnsupportedSchemaVersionError, without writing, for a database newer than SCHEMA_VERSION.
 */
export function migrate(db: DatabaseSync, path = 'the database'): SchemaInfo {
  const before = userVersion(db);
  if (before > SCHEMA_VERSION) throw new UnsupportedSchemaVersionError(path, before, SCHEMA_VERSION);
  if (before === SCHEMA_VERSION) return { hasBody: noteColumns(db).has('body') };

  db.exec('BEGIN IMMEDIATE');
  try {
    // Re-read under the write lock: another process may have migrated while we waited.
    const version = userVersion(db);
    if (version > SCHEMA_VERSION) throw new UnsupportedSchemaVersionError(path, version, SCHEMA_VERSION);
    if (version < 1) migrateToV1(db, noteColumns(db));
    db.exec(`PRAGMA user_version = ${String(SCHEMA_VERSION)}`);
    db.exec('COMMIT');
  } catch (error) {
    // DatabaseSync#isTransaction needs Node >= 22.16, so roll back unconditionally and keep both errors
    // if SQLite had already ended the transaction itself.
    try {
      db.exec('ROLLBACK');
    } catch (rollbackError) {
      throw new AggregateError([error, rollbackError], 'Migration failed and could not be rolled back.', {
        cause: rollbackError,
      });
    }
    throw error;
  }
  return { hasBody: noteColumns(db).has('body') };
}

function text(value: SQLOutputValue | undefined): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'bigint') return value.toString();
  return '';
}

function toNote(row: Record<string, SQLOutputValue>): Note {
  return {
    id: Number(row.id),
    title: text(row.title),
    content: text(row.content),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

const COLUMNS = 'id, title, content, created_at, updated_at';

/**
 * Opens the connection and prepares it in a safe order: busy_timeout first, then the schema-version check
 * (before anything is written, so a newer database is left byte-for-byte untouched), then WAL journal mode
 * (outside any transaction), then the migration. Any failure closes the connection before rethrowing.
 */
function openDatabase(path: string): { db: DatabaseSync; schema: SchemaInfo } {
  const { DatabaseSync } = loadSqlite();
  let db: DatabaseSync;
  try {
    db = new DatabaseSync(path);
  } catch (error) {
    throw new NoteStoreOpenError(path, error);
  }
  try {
    db.exec(`PRAGMA busy_timeout = ${String(BUSY_TIMEOUT_MS)}`);
    const version = userVersion(db);
    if (version > SCHEMA_VERSION) throw new UnsupportedSchemaVersionError(path, version, SCHEMA_VERSION);
    // WAL: readers never block the writer and a crash mid-write cannot corrupt the file.
    // ':memory:' databases report 'memory' and stay that way, which is fine.
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA foreign_keys = ON');
    return { db, schema: migrate(db, path) };
  } catch (error) {
    db.close();
    if (error instanceof UnsupportedSchemaVersionError) throw error;
    throw new NoteStoreOpenError(path, error);
  }
}

/** Opens (and migrates) a SQLite-backed NoteStore. `path` may be ':memory:'. Never writes to stdout/stderr. */
export function openSqliteStore(path: string): NoteStore {
  const { db, schema } = openDatabase(path);
  const { hasBody } = schema;
  const guard = createOpenGuard();

  const selectAll: StatementSync = db.prepare(`SELECT ${COLUMNS} FROM notes ORDER BY id ASC`);
  const selectOne = db.prepare(`SELECT ${COLUMNS} FROM notes WHERE id = ?`);
  // Legacy tables keep `body NOT NULL`, so it is written alongside `content`.
  const insert = db.prepare(
    hasBody
      ? 'INSERT INTO notes (title, content, body, created_at, updated_at) VALUES (:title, :content, :content, :now, :now)'
      : 'INSERT INTO notes (title, content, created_at, updated_at) VALUES (:title, :content, :now, :now)',
  );
  const updateOne = db.prepare(
    hasBody
      ? 'UPDATE notes SET title = :title, content = :content, body = :content, updated_at = :now WHERE id = :id'
      : 'UPDATE notes SET title = :title, content = :content, updated_at = :now WHERE id = :id',
  );
  const deleteOne = db.prepare('DELETE FROM notes WHERE id = ?');

  const list = (): Note[] => {
    guard.assertOpen();
    return selectAll.all().map(toNote);
  };
  const get = (id: number): Note | undefined => {
    guard.assertOpen();
    assertNoteId(id);
    const row = selectOne.get(id);
    return row ? toNote(row) : undefined;
  };

  return {
    list,
    get,
    create(input: NoteInput) {
      guard.assertOpen();
      const { title, content } = normalizeNoteInput(input);
      const now = new Date().toISOString();
      const result = insert.run({ title, content, now });
      return { id: Number(result.lastInsertRowid), title, content, createdAt: now, updatedAt: now };
    },
    update(id, input) {
      guard.assertOpen();
      assertNoteId(id);
      const { title, content } = normalizeNoteInput(input);
      const now = new Date().toISOString();
      const result = updateOne.run({ id, title, content, now });
      return Number(result.changes) > 0 ? get(id) : undefined;
    },
    remove(id) {
      guard.assertOpen();
      assertNoteId(id);
      return Number(deleteOne.run(id).changes) > 0;
    },
    // Search runs in JavaScript through the shared matcher so it is Unicode-aware and identical to the
    // memory store; SQL LIKE would only fold ASCII and would treat % and _ as wildcards.
    search(query) {
      return list().filter((note) => matchesQuery(note, query));
    },
    close() {
      if (guard.markClosed()) db.close();
    },
  };
}
