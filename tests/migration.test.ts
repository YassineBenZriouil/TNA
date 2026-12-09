import { chmodSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  NoteStoreOpenError,
  openNoteStore,
  SCHEMA_VERSION,
  UnsupportedSchemaVersionError,
} from '../src/storage/index.js';
import {
  BOTH_SCHEMA,
  CURRENT_SCHEMA,
  useTempTnaHome,
  V0_SCHEMA,
  V1_SCHEMA,
  withRaw,
  writeFixture,
} from './fixtures/legacy-schemas.js';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const tempDir = useTempTnaHome('tna-migrate-');
const dbPath = (): string => join(tempDir(), 'notes.db');

function userVersion(path: string): number {
  return withRaw(path, (db) => Number(db.prepare('PRAGMA user_version').get()?.user_version));
}

function rawRows(path: string, columns: string): unknown[] {
  return withRaw(path, (db) => db.prepare(`SELECT ${columns} FROM notes ORDER BY id`).all().map((row) => ({ ...row })));
}

/** Opening again must be a no-op: same rows, same version, and nothing written. */
function expectReopenIsNoop(path: string): void {
  const before = rawRows(path, '*');
  const store = openNoteStore({ path });
  store.close();
  expect(rawRows(path, '*')).toEqual(before);
  expect(userVersion(path)).toBe(SCHEMA_VERSION);
}

describe('schema migration', () => {
  it('(a) migrates a v1 table (title, body) without losing data', () => {
    const path = writeFixture(dbPath(), [
      V1_SCHEMA,
      `INSERT INTO notes (title, body, created_at) VALUES ('Shopping', 'milk', '2024-05-01 10:20:30')`,
      `INSERT INTO notes (title, body) VALUES (NULL, 'no title here')`,
      `INSERT INTO notes (title, body, created_at) VALUES ('Unicode', 'naïve 日本語 🎉', '2024-06-01 00:00:00')`,
    ]);
    expect(userVersion(path)).toBe(0);

    const store = openNoteStore({ path });
    const [first, second, third] = store.list();
    expect(first).toEqual({
      id: 1,
      title: 'Shopping',
      content: 'milk',
      createdAt: '2024-05-01T10:20:30.000Z',
      updatedAt: '2024-05-01T10:20:30.000Z',
    });
    expect(second).toMatchObject({ id: 2, title: '', content: 'no title here' });
    expect(second?.createdAt).toMatch(ISO);
    expect(third).toMatchObject({ id: 3, content: 'naïve 日本語 🎉' });

    // The legacy body column is NOT NULL: inserts and updates must keep writing it.
    expect(store.create({ title: 'New', content: 'after migration' }).id).toBe(4);
    expect(store.update(1, { title: 'Shopping', content: 'oat milk' })?.content).toBe('oat milk');
    store.close();

    expect(userVersion(path)).toBe(SCHEMA_VERSION);
    expect(rawRows(path, 'id, body, content')).toEqual([
      { id: 1, body: 'oat milk', content: 'oat milk' },
      { id: 2, body: 'no title here', content: 'no title here' },
      { id: 3, body: 'naïve 日本語 🎉', content: 'naïve 日本語 🎉' },
      { id: 4, body: 'after migration', content: 'after migration' },
    ]);
    expectReopenIsNoop(path);
  });

  it('(b) migrates the even older table without a title column', () => {
    const path = writeFixture(dbPath(), [
      V0_SCHEMA,
      `INSERT INTO notes (body, created_at) VALUES ('old', '2023-01-02 03:04:05')`,
      `INSERT INTO notes (body, created_at) VALUES ('older', 'not a date')`,
    ]);
    const store = openNoteStore({ path });
    const [first, second] = store.list();
    expect(first).toEqual({
      id: 1,
      title: '',
      content: 'old',
      createdAt: '2023-01-02T03:04:05.000Z',
      updatedAt: '2023-01-02T03:04:05.000Z',
    });
    // Unparseable legacy timestamps are kept verbatim rather than lost.
    expect(second).toMatchObject({ id: 2, content: 'older', createdAt: 'not a date', updatedAt: 'not a date' });
    expect(store.create({ title: 't', content: 'c' }).id).toBe(3);
    store.close();
    expectReopenIsNoop(path);
  });

  it('(c) migrates a table with both body and content, never overwriting existing content', () => {
    const path = writeFixture(dbPath(), [
      BOTH_SCHEMA,
      `INSERT INTO notes (title, body, content, created_at) VALUES ('kept', 'stale body', 'newer content', '2024-01-01 00:00:00')`,
      `INSERT INTO notes (title, body, content, created_at) VALUES ('filled', 'from body', NULL, '2024-01-02 00:00:00')`,
      `INSERT INTO notes (title, body, content, created_at) VALUES ('blank', 'from body too', '', '2024-01-03 00:00:00')`,
    ]);
    const store = openNoteStore({ path });
    expect(store.list().map((n) => [n.title, n.content])).toEqual([
      ['kept', 'newer content'],
      ['filled', 'from body'],
      ['blank', 'from body too'],
    ]);
    expect(store.create({ title: 'n', content: 'written to both' }).id).toBe(4);
    store.close();
    expect(rawRows(path, 'id, body, content')).toEqual([
      { id: 1, body: 'stale body', content: 'newer content' },
      { id: 2, body: 'from body', content: 'from body' },
      { id: 3, body: 'from body too', content: 'from body too' },
      { id: 4, body: 'written to both', content: 'written to both' },
    ]);
    expectReopenIsNoop(path);
  });

  it('(d) stamps an unversioned current-schema database (TNA 2.0.0) without changing rows', () => {
    const path = writeFixture(dbPath(), [
      CURRENT_SCHEMA,
      `INSERT INTO notes (title, content, created_at, updated_at)
       VALUES ('t', 'c', '2025-01-01T00:00:00.000Z', '2025-02-01T00:00:00.000Z')`,
    ]);
    const before = rawRows(path, '*');
    const store = openNoteStore({ path });
    expect(store.list()).toEqual([
      { id: 1, title: 't', content: 'c', createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-02-01T00:00:00.000Z' },
    ]);
    store.close();
    expect(rawRows(path, '*')).toEqual(before);
    expect(userVersion(path)).toBe(SCHEMA_VERSION);
    expectReopenIsNoop(path);
  });

  it('creates a fresh database at the current version', () => {
    const store = openNoteStore({ path: dbPath() });
    store.create({ title: 'a', content: 'b' });
    store.close();
    expect(userVersion(dbPath())).toBe(SCHEMA_VERSION);
    expectReopenIsNoop(dbPath());
  });

  it('migrates an empty v1 table and is idempotent across reopens', () => {
    const path = writeFixture(dbPath(), [V1_SCHEMA]);
    const first = openNoteStore({ path });
    first.create({ title: 'a', content: 'b' });
    first.close();
    for (let i = 0; i < 3; i++) {
      const again = openNoteStore({ path });
      expect(again.list()).toMatchObject([{ id: 1, title: 'a', content: 'b' }]);
      again.close();
    }
    expectReopenIsNoop(path);
  });

  it('refuses a database from a newer TNA and leaves the file byte-for-byte untouched', () => {
    const path = writeFixture(dbPath(), [
      `CREATE TABLE notes (id INTEGER PRIMARY KEY, future_column TEXT)`,
      `INSERT INTO notes (future_column) VALUES ('from the future')`,
      `PRAGMA user_version = ${String(SCHEMA_VERSION + 1)}`,
    ]);
    const bytes = readFileSync(path);
    let caught: unknown;
    try {
      openNoteStore({ path });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(UnsupportedSchemaVersionError);
    expect(caught).toMatchObject({ found: SCHEMA_VERSION + 1, supported: SCHEMA_VERSION });
    expect((caught as Error).message).toContain('Update TNA');
    expect(readFileSync(path).equals(bytes)).toBe(true);
    expect(withRaw(path, (db) => db.prepare('PRAGMA journal_mode').get()?.journal_mode)).toBe('delete');
  });

  it('rolls a failed migration back completely: no new columns, no version stamp, rows intact', () => {
    const path = writeFixture(dbPath(), [
      V1_SCHEMA,
      `INSERT INTO notes (title, body, created_at) VALUES (NULL, 'keep me', '2024-05-01 10:20:30')`,
      // Makes the migration's first UPDATE fail after the ALTER TABLEs have already run.
      `CREATE TRIGGER block_updates BEFORE UPDATE ON notes BEGIN SELECT RAISE(ABORT, 'blocked by fixture'); END`,
    ]);
    const columnsBefore = withRaw(path, (db) => db.prepare('PRAGMA table_info(notes)').all().map((c) => c.name));
    const rowsBefore = rawRows(path, '*');

    expect(() => openNoteStore({ path })).toThrow(NoteStoreOpenError);
    expect(() => openNoteStore({ path })).toThrow('blocked by fixture');

    expect(userVersion(path)).toBe(0);
    expect(withRaw(path, (db) => db.prepare('PRAGMA table_info(notes)').all().map((c) => c.name))).toEqual(
      columnsBefore,
    );
    expect(rawRows(path, '*')).toEqual(rowsBefore);
  });

  it('wraps unreadable files in a clear NoteStoreOpenError', () => {
    const path = dbPath();
    writeFileSync(path, 'this is not a sqlite database, just some text that is long enough to have a header');
    expect(() => openNoteStore({ path })).toThrow(NoteStoreOpenError);
    expect(() => openNoteStore({ path })).toThrow(`Cannot open the notes database at ${path}`);
    expect(readFileSync(path, 'utf8')).toContain('this is not a sqlite database');
  });
});

describe('durability and permissions', () => {
  it('uses WAL journal mode for file databases', () => {
    const store = openNoteStore({ path: dbPath() });
    store.create({ title: 't', content: 'c' });
    expect(withRaw(dbPath(), (db) => db.prepare('PRAGMA journal_mode').get()?.journal_mode)).toBe('wal');
    store.close();
  });

  it('lets two connections share one file (the second waits instead of failing)', () => {
    const a = openNoteStore({ path: dbPath() });
    const b = openNoteStore({ path: dbPath() });
    a.create({ title: 'from a', content: '1' });
    b.create({ title: 'from b', content: '2' });
    expect(a.list().map((n) => n.title)).toEqual(['from a', 'from b']);
    a.close();
    b.close();
  });

  it.skipIf(process.platform === 'win32')('creates the database 0600 in a 0700 directory it creates', () => {
    const nested = join(tempDir(), 'deep', 'er');
    const path = join(nested, 'notes.db');
    const store = openNoteStore({ path });
    expect(statSync(nested).mode & 0o777).toBe(0o700);
    expect(statSync(path).mode & 0o777).toBe(0o600);
    store.close();
  });

  it.skipIf(process.platform === 'win32')('tightens an existing database and directory in TNA_HOME', () => {
    const home = process.env.TNA_HOME ?? '';
    mkdirSync(home, { recursive: true });
    const path = writeFixture(join(home, 'notes.db'), []);
    chmodSync(path, 0o644);
    chmodSync(home, 0o755);
    openNoteStore().close();
    expect(statSync(home).mode & 0o777).toBe(0o700);
    expect(statSync(path).mode & 0o777).toBe(0o600);
  });

  it.skipIf(process.platform === 'win32')('never changes the mode of an existing directory outside TNA_HOME', () => {
    const shared = tempDir();
    chmodSync(shared, 0o755);
    openNoteStore({ path: join(shared, 'custom.db') }).close();
    expect(statSync(shared).mode & 0o777).toBe(0o755);
  });
});
