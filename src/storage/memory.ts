import type { Note, NoteInput, NoteStore } from '../types/note.js';
import { matchesQuery } from './search.js';

/** In-memory NoteStore with the same semantics as the SQLite store (ids are never reused). */
export function createMemoryStore(seed: NoteInput[] = []): NoteStore {
  const notes = new Map<number, Note>();
  let nextId = 1;

  const copy = (note: Note): Note => ({ ...note });

  const create = (input: NoteInput): Note => {
    const now = new Date().toISOString();
    const note: Note = { id: nextId++, title: input.title, content: input.content, createdAt: now, updatedAt: now };
    notes.set(note.id, note);
    return copy(note);
  };

  for (const input of seed) create(input);

  const list = (): Note[] => [...notes.values()].sort((a, b) => a.id - b.id).map(copy);

  return {
    list,
    get(id) {
      const note = notes.get(id);
      return note ? copy(note) : undefined;
    },
    create,
    update(id, input) {
      const existing = notes.get(id);
      if (!existing) return undefined;
      const updated: Note = { ...existing, title: input.title, content: input.content, updatedAt: new Date().toISOString() };
      notes.set(id, updated);
      return copy(updated);
    },
    remove(id) {
      return notes.delete(id);
    },
    search(query) {
      return list().filter((note) => matchesQuery(note, query));
    },
    close() {
      // Nothing to release.
    },
  };
}
