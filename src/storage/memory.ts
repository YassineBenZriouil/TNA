import type { Note, NoteInput, NoteStore } from '../types/note.js';
import { matchesQuery } from './search.js';
import { assertNoteId, createOpenGuard, normalizeNoteInput } from './validate.js';

/**
 * In-memory NoteStore with the same semantics as the SQLite store: ids are never reused, input is
 * validated with normalizeNoteInput (NoteValidationError), and calls after close() throw StoreClosedError.
 */
export function createMemoryStore(seed: NoteInput[] = []): NoteStore {
  const notes = new Map<number, Note>();
  const guard = createOpenGuard();
  let nextId = 1;

  const copy = (note: Note): Note => ({ ...note });

  const create = (input: NoteInput): Note => {
    guard.assertOpen();
    const { title, content } = normalizeNoteInput(input);
    const now = new Date().toISOString();
    const note: Note = { id: nextId++, title, content, createdAt: now, updatedAt: now };
    notes.set(note.id, note);
    return copy(note);
  };

  for (const input of seed) create(input);

  const list = (): Note[] => {
    guard.assertOpen();
    return [...notes.values()].sort((a, b) => a.id - b.id).map(copy);
  };

  return {
    list,
    get(id) {
      guard.assertOpen();
      assertNoteId(id);
      const note = notes.get(id);
      return note ? copy(note) : undefined;
    },
    create,
    update(id, input) {
      guard.assertOpen();
      assertNoteId(id);
      const { title, content } = normalizeNoteInput(input);
      const existing = notes.get(id);
      if (!existing) return undefined;
      const updated: Note = { ...existing, title, content, updatedAt: new Date().toISOString() };
      notes.set(id, updated);
      return copy(updated);
    },
    remove(id) {
      guard.assertOpen();
      assertNoteId(id);
      return notes.delete(id);
    },
    search(query) {
      return list().filter((note) => matchesQuery(note, query));
    },
    close() {
      guard.markClosed();
    },
  };
}
