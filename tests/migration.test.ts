import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openNoteStore } from '../src/storage/index.js';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

// Exact v1 schema created by the old storage.js (body NOT NULL, nullable title, DATETIME default).
const V1_SCHEMA = `CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    body TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`;

// Even older shape: no title column at all.
const V0_SCHEMA = `CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    body TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tna-migrate-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function fixture(schema: string, inserts: string[]): string {
  const path = join(dir, 'notes.db');
  const db = new DatabaseSync(path);
  db.exec(schema);
  for (const sql of inserts) db.exec(sql);
  db.close();
  return path;
}

describe('legacy schema migration', () => {
  it('migrates a v1 table (title, body) without losing data', () => {
    const path = fixture(V1_SCHEMA, [
      `INSERT INTO notes (title, body, created_at) VALUES ('Shopping', 'milk', '2024-05-01 10:20:30')`,
      `INSERT INTO notes (title, body) VALUES (NULL, 'no title here')`,
    ]);

    const store = openNoteStore({ path });
    const [first, second] = store.list();
    expect(first).toEqual({
      id: 1,
      title: 'Shopping',
      content: 'milk',
      createdAt: '2024-05-01T10:20:30.000Z',
      updatedAt: '2024-05-01T10:20:30.000Z',
    });
    expect(second).toMatchObject({ id: 2, title: '', content: 'no title here' });
    expect(second?.createdAt).toMatch(ISO);

    // The legacy body column is NOT NULL: inserts and updates must keep writing it.
    const created = store.create({ title: 'New', content: 'after migration' });
    expect(created.id).toBe(3);
    expect(store.update(1, { title: 'Shopping', content: 'oat milk' })?.content).toBe('oat milk');
    store.close();

    const raw = new DatabaseSync(path);
    const bodies = raw.prepare('SELECT id, body, content FROM notes ORDER BY id').all();
    raw.close();
    expect(bodies).toEqual([
      { id: 1, body: 'oat milk', content: 'oat milk' },
      { id: 2, body: 'no title here', content: 'no title here' },
      { id: 3, body: 'after migration', content: 'after migration' },
    ]);
  });

  it('migrates a table with body but no title', () => {
    const path = fixture(V0_SCHEMA, [`INSERT INTO notes (body, created_at) VALUES ('old', '2023-01-02 03:04:05')`]);
    const store = openNoteStore({ path });
    expect(store.list()).toEqual([
      { id: 1, title: '', content: 'old', createdAt: '2023-01-02T03:04:05.000Z', updatedAt: '2023-01-02T03:04:05.000Z' },
    ]);
    expect(store.create({ title: 't', content: 'c' }).id).toBe(2);
    store.close();
  });

  it('migrates an empty v1 table and is idempotent across reopens', () => {
    const path = fixture(V1_SCHEMA, []);
    const first = openNoteStore({ path });
    first.create({ title: 'a', content: 'b' });
    first.close();

    const second = openNoteStore({ path });
    expect(second.list()).toMatchObject([{ id: 1, title: 'a', content: 'b' }]);
    second.close();

    const third = openNoteStore({ path });
    expect(third.list()).toHaveLength(1);
    third.close();
  });
});
