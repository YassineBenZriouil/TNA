import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach } from 'vitest';

/** (a) Exact v1 schema created by the old storage.js (body NOT NULL, nullable title, DATETIME default). */
export const V1_SCHEMA = `CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    body TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`;

/** (b) Even older shape: no title column at all. */
export const V0_SCHEMA = `CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    body TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`;

/** (c) A half-migrated table that already has both body and content. */
export const BOTH_SCHEMA = `CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    body TEXT NOT NULL,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`;

/** (d) The current schema, as written by TNA 2.0.0 before user_version was stamped. */
export const CURRENT_SCHEMA = `CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`;

/** Builds a database file at `path` from raw SQL, bypassing TNA entirely. */
export function writeFixture(path: string, statements: string[]): string {
  const db = new DatabaseSync(path);
  for (const sql of statements) db.exec(sql);
  db.close();
  return path;
}

/** Runs `fn` against a raw connection to `path` and closes it. */
export function withRaw<T>(path: string, fn: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync(path);
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

/**
 * Gives every test a fresh temp dir and points TNA_HOME at it, so nothing can ever reach the real ~/.tna
 * even if a code path falls back to the default location. Returns a getter for the current dir.
 */
export function useTempTnaHome(prefix: string): () => string {
  let dir = '';
  let previous: string | undefined;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), prefix));
    previous = process.env.TNA_HOME;
    process.env.TNA_HOME = join(dir, 'home');
  });
  afterEach(() => {
    if (previous === undefined) delete process.env.TNA_HOME;
    else process.env.TNA_HOME = previous;
    rmSync(dir, { recursive: true, force: true });
  });
  return () => dir;
}
