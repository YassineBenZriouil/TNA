import type { Note } from '../types/note.js';

/** Shared search semantics for every store: case-insensitive substring match on title and content. */
export function matchesQuery(note: Note, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === '') return true;
  return note.title.toLowerCase().includes(needle) || note.content.toLowerCase().includes(needle);
}
