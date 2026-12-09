import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createMemoryStore,
  MAX_CONTENT_LENGTH,
  MAX_TITLE_LENGTH,
  NoteValidationError,
  openNoteStore,
  StoreClosedError,
} from '../../src/storage/index.js';
import type { NoteStore } from '../../src/types/note.js';
import { useTempTnaHome } from '../fixtures/legacy-schemas.js';

const tempDir = useTempTnaHome('tna-contract-');

// One contract, three implementations: they must behave identically.
const factories: [string, () => NoteStore][] = [
  ['memory store', () => createMemoryStore()],
  ['sqlite :memory:', () => openNoteStore({ path: ':memory:' })],
  ['sqlite file', () => openNoteStore({ path: join(tempDir(), 'notes.db') })],
];

function validationError(fn: () => unknown): NoteValidationError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(NoteValidationError);
    return error as NoteValidationError;
  }
  throw new Error('expected a NoteValidationError');
}

describe.each(factories)('NoteStore contract: %s', (_name, factory) => {
  it('trims titles but keeps content exactly as written', () => {
    const store = factory();
    const note = store.create({ title: '  Padded title \n', content: '  indented\n\nbody  ' });
    expect(note).toMatchObject({ title: 'Padded title', content: '  indented\n\nbody  ' });
    expect(store.get(note.id)).toEqual(note);
    const updated = store.update(note.id, { title: '\tNew ', content: 'x' });
    expect(updated).toMatchObject({ title: 'New', content: 'x' });
    store.close();
  });

  it('allows empty titles and rejects empty or blank content', () => {
    const store = factory();
    expect(store.create({ title: '', content: 'c' }).title).toBe('');
    for (const content of ['', '   ', '\n\t']) {
      const error = validationError(() => store.create({ title: 't', content }));
      expect(error).toMatchObject({ field: 'content', code: 'empty', name: 'NoteValidationError' });
      expect(error.message).toBe('Note content cannot be empty.');
    }
    const existing = store.create({ title: 't', content: 'c' });
    expect(validationError(() => store.update(existing.id, { title: 't', content: ' ' })).field).toBe('content');
    expect(store.get(existing.id)?.content).toBe('c');
    expect(store.list()).toHaveLength(2);
    store.close();
  });

  it('caps title and content length, counting code points', () => {
    const store = factory();
    expect(store.create({ title: 'a'.repeat(MAX_TITLE_LENGTH), content: 'ok' }).title).toHaveLength(MAX_TITLE_LENGTH);
    // Emoji are two UTF-16 units each but count as one character.
    expect(store.create({ title: '🎉'.repeat(MAX_TITLE_LENGTH), content: 'ok' }).id).toBeGreaterThan(0);
    expect(validationError(() => store.create({ title: 'a'.repeat(MAX_TITLE_LENGTH + 1), content: 'c' }))).toMatchObject({
      field: 'title',
      code: 'too-long',
    });
    expect(store.create({ title: 't', content: 'b'.repeat(MAX_CONTENT_LENGTH) }).content).toHaveLength(MAX_CONTENT_LENGTH);
    expect(
      validationError(() => store.create({ title: 't', content: 'b'.repeat(MAX_CONTENT_LENGTH + 1) })),
    ).toMatchObject({ field: 'content', code: 'too-long' });
    expect(store.list()).toHaveLength(3);
    store.close();
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])('rejects id %s', (id) => {
    const store = factory();
    store.create({ title: 't', content: 'c' });
    expect(validationError(() => store.get(id)).field).toBe('id');
    expect(validationError(() => store.update(id, { title: 't', content: 'c' })).field).toBe('id');
    expect(validationError(() => store.remove(id)).field).toBe('id');
    expect(store.list()).toHaveLength(1);
    store.close();
  });

  it('returns undefined / false for unknown positive ids', () => {
    const store = factory();
    expect(store.get(99)).toBeUndefined();
    expect(store.update(99, { title: 't', content: 'c' })).toBeUndefined();
    expect(store.remove(99)).toBe(false);
    store.close();
  });

  it('searches case-insensitively, Unicode-aware, with no wildcard characters', () => {
    const store = factory();
    store.create({ title: 'Groceries', content: 'Milk and EGGS' }); // 1
    store.create({ title: 'Café notes', content: 'ÉLAN and Straße' }); // 2
    store.create({ title: '100% done', content: 'snake_case and C:\\path' }); // 3
    store.create({ title: 'Ελληνικά', content: 'ΣΟΦΙΑ 日本語 🎉' }); // 4
    store.create({ title: 'decomposed', content: 'cafe\u0301' }); // 5: "café" in NFD
    const ids = (query: string): number[] => store.search(query).map((n) => n.id);

    expect(ids('eggs')).toEqual([1]);
    expect(ids('CAFÉ')).toEqual([2, 5]); // NFC query matches the NFD note too
    expect(ids('élan')).toEqual([2]);
    expect(ids('straße')).toEqual([2]);
    expect(ids('σοφια')).toEqual([4]);
    expect(ids('日本')).toEqual([4]);
    expect(ids('🎉')).toEqual([4]);
    expect(ids('%')).toEqual([3]);
    expect(ids('_')).toEqual([3]);
    expect(ids('\\')).toEqual([3]);
    expect(ids('a%e')).toEqual([]);
    expect(ids('m_lk')).toEqual([]);
    expect(ids("'; DROP TABLE notes; --")).toEqual([]);
    expect(ids('  eggs  ')).toEqual([1]);
    expect(ids('')).toEqual([1, 2, 3, 4, 5]);
    expect(ids('   ')).toEqual([1, 2, 3, 4, 5]);
    expect(store.list()).toHaveLength(5);
    store.close();
  });

  it('never reuses ids and returns copies', () => {
    const store = factory();
    const a = store.create({ title: 'a', content: 'a' });
    const b = store.create({ title: 'b', content: 'b' });
    expect(store.remove(b.id)).toBe(true);
    expect(store.create({ title: 'c', content: 'c' }).id).toBe(3);
    const fetched = store.get(a.id);
    if (fetched) fetched.title = 'mutated';
    expect(store.get(a.id)?.title).toBe('a');
    store.close();
  });

  it('makes close() idempotent and rejects every call after it', () => {
    const store = factory();
    store.create({ title: 't', content: 'c' });
    store.close();
    expect(() => {
      store.close();
    }).not.toThrow();
    const calls: (() => unknown)[] = [
      () => store.list(),
      () => store.get(1),
      () => store.create({ title: 't', content: 'c' }),
      () => store.update(1, { title: 't', content: 'c' }),
      () => store.remove(1),
      () => store.search('t'),
    ];
    for (const call of calls) {
      expect(call).toThrow(StoreClosedError);
      expect(call).toThrow('The note store is closed.');
    }
  });
});

describe('createMemoryStore seeds', () => {
  it('validates seeds like any other create', () => {
    expect(createMemoryStore([{ title: ' one ', content: '1' }]).list()[0]?.title).toBe('one');
    expect(() => createMemoryStore([{ title: 't', content: '' }])).toThrow(NoteValidationError);
  });
});
