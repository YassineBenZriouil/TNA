import type { NoteInput } from '../types/note.js';
import { NoteValidationError, StoreClosedError } from './errors.js';

/** Longest accepted title, in Unicode code points (after trimming). One sidebar line, with room to spare. */
export const MAX_TITLE_LENGTH = 200;

/** Longest accepted note body, in Unicode code points. About 100 KB of text: generous for a terminal note. */
export const MAX_CONTENT_LENGTH = 100_000;

function codePoints(value: string): number {
  let count = 0;
  for (const _ of value) count++;
  return count;
}

/**
 * Validates and normalises a note before it is written. Shared by every store so they behave identically.
 * - title: trimmed; may be empty; at most MAX_TITLE_LENGTH code points.
 * - content: kept as written; must contain a non-whitespace character; at most MAX_CONTENT_LENGTH code points.
 */
export function normalizeNoteInput(input: NoteInput): NoteInput {
  const { title: rawTitle, content } = input as { title: unknown; content: unknown };
  if (typeof rawTitle !== 'string') throw new NoteValidationError('title', 'invalid', 'Note title must be text.');
  if (typeof content !== 'string') throw new NoteValidationError('content', 'invalid', 'Note content must be text.');
  const title = rawTitle.trim();
  if (codePoints(title) > MAX_TITLE_LENGTH) {
    throw new NoteValidationError('title', 'too-long', `Note title is too long (max ${MAX_TITLE_LENGTH} characters).`);
  }
  if (content.trim() === '') throw new NoteValidationError('content', 'empty', 'Note content cannot be empty.');
  if (codePoints(content) > MAX_CONTENT_LENGTH) {
    throw new NoteValidationError(
      'content',
      'too-long',
      `Note content is too long (max ${MAX_CONTENT_LENGTH} characters).`,
    );
  }
  return { title, content };
}

/** Ids are positive safe integers. Anything else is a caller bug, reported as a NoteValidationError. */
export function assertNoteId(id: number): void {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new NoteValidationError('id', 'invalid', `Note id must be a positive whole number (got ${String(id)}).`);
  }
}

/** Tracks whether a store is open, so both stores share the same closed-store behaviour. */
export interface OpenGuard {
  /** Throws StoreClosedError once the store is closed. */
  assertOpen(): void;
  /** Marks the store closed. Returns false when it was already closed (close() is idempotent). */
  markClosed(): boolean;
}

export function createOpenGuard(): OpenGuard {
  let open = true;
  return {
    assertOpen() {
      if (!open) throw new StoreClosedError();
    },
    markClosed() {
      if (!open) return false;
      open = false;
      return true;
    },
  };
}
