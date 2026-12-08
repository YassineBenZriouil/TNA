import type { DatabaseSync, SQLOutputValue, StatementSync } from 'node:sqlite';
import type { Note, NoteInput, NoteStore } from '../types/note.js';
import { matchesQuery } from './search.js';
import { loadSqlite } from './sqlite-loader.js';

const CREATE_NOTES = `CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`;

const ISO_NOW_SQL = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

interface SchemaInfo {
  /** Legacy (v1) databases have a `body TEXT NOT NULL` column that must keep being written. */
  hasBody: boolean;
}

/**
 * Brings the `notes` table to the current schema without ever dropping data.
 * - absent table: create it;
 * - legacy table (v1: `title?, body NOT NULL, created_at DATETIME`): add the missing columns,
 *   copy `body` into `content`, NULL titles to '', and legacy `YYYY-MM-DD HH:MM:SS` timestamps to ISO.
 * Idempotent: safe to run on every open.
 */
export function migrate(db: DatabaseSync): SchemaInfo {
  const columns = new Set(
    db
      .prepare('PRAGMA table_info(notes)')
      .all()
      .map((row) => String(row.name)),
  );
  if (columns.size === 0) {
    db.exec(CREATE_NOTES);
    return { hasBody: false };
  }

  const hasBody = columns.has('body');
  db.exec('BEGIN');
  try {
    if (!columns.has('title')) db.exec(`ALTER TABLE notes ADD COLUMN title TEXT NOT NULL DEFAULT ''`);
    if (!columns.has('content')) db.exec(`ALTER TABLE notes ADD COLUMN content TEXT NOT NULL DEFAULT ''`);
    if (!columns.has('created_at')) db.exec(`ALTER TABLE notes ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`);
    if (!columns.has('updated_at')) db.exec(`ALTER TABLE notes ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''`);
    if (hasBody) {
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
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return { hasBody };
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

/** Opens (and migrates) a SQLite-backed NoteStore. `path` may be ':memory:'. */
export function openSqliteStore(path: string): NoteStore {
  const { DatabaseSync } = loadSqlite();
  const db = new DatabaseSync(path);
  const { hasBody } = migrate(db);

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
  // Tracked locally: DatabaseSync#isOpen is not available on every supported Node version.
  let open = true;

  const list = (): Note[] => selectAll.all().map(toNote);
  const get = (id: number): Note | undefined => {
    const row = selectOne.get(id);
    return row ? toNote(row) : undefined;
  };

  return {
    list,
    get,
    create(input: NoteInput) {
      const now = new Date().toISOString();
      const result = insert.run({ title: input.title, content: input.content, now });
      return { id: Number(result.lastInsertRowid), title: input.title, content: input.content, createdAt: now, updatedAt: now };
    },
    update(id, input) {
      const now = new Date().toISOString();
      const result = updateOne.run({ id, title: input.title, content: input.content, now });
      return Number(result.changes) > 0 ? get(id) : undefined;
    },
    remove(id) {
      return Number(deleteOne.run(id).changes) > 0;
    },
    search(query) {
      return list().filter((note) => matchesQuery(note, query));
    },
    close() {
      if (!open) return;
      open = false;
      db.close();
    },
  };
}
