import type { Note } from '../types/note.js';

function fold(value: string): string {
  return value.normalize('NFC').toLowerCase();
}

/**
 * Shared search semantics for every store: case-insensitive, Unicode-normalised (NFC) substring match on
 * title and content. Matching is done in JavaScript, never with SQL LIKE (which only folds ASCII case and
 * treats % and _ as wildcards), so `%`, `_` and `\` are plain characters. A blank query matches every note.
 */
export function matchesQuery(note: Note, query: string): boolean {
  const needle = fold(query.trim());
  if (needle === '') return true;
  return fold(note.title).includes(needle) || fold(note.content).includes(needle);
}
