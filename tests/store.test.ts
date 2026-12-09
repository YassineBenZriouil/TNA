import { statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createMemoryStore, openNoteStore } from '../src/storage/index.js';
import type { NoteStore } from '../src/types/note.js';
import { useTempTnaHome } from './fixtures/legacy-schemas.js';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const tempDir = useTempTnaHome('tna-store-');

const factories: [string, () => NoteStore][] = [
  ['memory store', () => createMemoryStore()],
  ['sqlite :memory:', () => openNoteStore({ path: ':memory:' })],
  ['sqlite file', () => openNoteStore({ path: join(tempDir(), 'notes.db') })],
];

describe.each(factories)('%s', (_name, factory) => {
  it('creates, reads, updates, searches and removes notes', () => {
    const store = factory();
    expect(store.list()).toEqual([]);

    const a = store.create({ title: 'Groceries', content: 'Milk and EGGS' });
    const b = store.create({ title: 'Ideas', content: 'tna rewrite' });
    expect(a.id).toBe(1);
    expect(b.id).toBe(2);
    expect(a.createdAt).toMatch(ISO);
    expect(a.updatedAt).toBe(a.createdAt);
    expect(store.get(1)).toEqual(a);
    expect(store.get(99)).toBeUndefined();
    expect(store.list().map((n) => n.id)).toEqual([1, 2]);

    expect(store.search('eggs').map((n) => n.id)).toEqual([1]);
    expect(store.search('IDEAS').map((n) => n.id)).toEqual([2]);
    expect(store.search('zzz')).toEqual([]);

    const updated = store.update(2, { title: 'Ideas v2', content: 'done' });
    expect(updated).toMatchObject({ id: 2, title: 'Ideas v2', content: 'done', createdAt: b.createdAt });
    expect(store.update(99, { title: 'x', content: 'y' })).toBeUndefined();

    expect(store.remove(1)).toBe(true);
    expect(store.remove(1)).toBe(false);
    expect(store.list().map((n) => n.id)).toEqual([2]);

    // Ids are never reused after a delete.
    expect(store.create({ title: 'c', content: 'c' }).id).toBe(3);
    store.close();
  });
});

describe('createMemoryStore', () => {
  it('seeds notes in order', () => {
    const store = createMemoryStore([
      { title: 'one', content: '1' },
      { title: 'two', content: '2' },
    ]);
    expect(store.list().map((n) => [n.id, n.title])).toEqual([
      [1, 'one'],
      [2, 'two'],
    ]);
  });
});

describe('openNoteStore', () => {
  it('persists to $TNA_HOME/notes.db by default, creating a private directory and file', () => {
    const home = join(tempDir(), 'nested', 'home');
    process.env.TNA_HOME = home; // restored by useTempTnaHome
    const store = openNoteStore();
    store.create({ title: 't', content: 'c' });
    if (process.platform !== 'win32') {
      expect(statSync(home).mode & 0o777).toBe(0o700);
      expect(statSync(join(home, 'notes.db')).mode & 0o777).toBe(0o600);
      expect(statSync(join(home, 'notes.db-wal')).mode & 0o777).toBe(0o600);
    }
    store.close();
    const reopened = openNoteStore({ path: join(home, 'notes.db') });
    expect(reopened.list()).toHaveLength(1);
    reopened.close();
  });

  it('treats a blank TNA_HOME as unset rather than writing to the working directory', async () => {
    process.env.TNA_HOME = '   ';
    const { tnaHome } = await import('../src/storage/paths.js');
    expect(tnaHome()).toMatch(/\.tna$/);
  });
});
