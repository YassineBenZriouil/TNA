/** A stored note. Timestamps are ISO 8601 strings (UTC). */
export interface Note {
  id: number;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

/** The editable fields of a note. */
export interface NoteInput {
  title: string;
  content: string;
}

/** Synchronous note storage. Implemented by the SQLite store and the in-memory store. */
export interface NoteStore {
  /** All notes, ordered by id ascending. */
  list(): Note[];
  get(id: number): Note | undefined;
  create(input: NoteInput): Note;
  /** Returns the updated note, or undefined when no note has that id. */
  update(id: number, input: NoteInput): Note | undefined;
  /** Returns true when a note was deleted. */
  remove(id: number): boolean;
  /** Case-insensitive substring match on title and content, ordered by id ascending. */
  search(query: string): Note[];
  close(): void;
}
