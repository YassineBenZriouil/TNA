/** Which part of a note (or call) failed validation. */
export type NoteField = 'title' | 'content' | 'id';

/** Machine-readable reason for a NoteValidationError. */
export type NoteValidationCode = 'empty' | 'too-long' | 'invalid';

/** Thrown by every NoteStore when a write or lookup gets input it will not store. */
export class NoteValidationError extends Error {
  override readonly name = 'NoteValidationError';
  readonly field: NoteField;
  readonly code: NoteValidationCode;

  constructor(field: NoteField, code: NoteValidationCode, message: string) {
    super(message);
    this.field = field;
    this.code = code;
  }
}

/** Thrown by every NoteStore method (except close) once the store has been closed. */
export class StoreClosedError extends Error {
  override readonly name = 'StoreClosedError';

  constructor() {
    super('The note store is closed.');
  }
}

/** Thrown when the notes database was written by a newer TNA than this one. Nothing is modified. */
export class UnsupportedSchemaVersionError extends Error {
  override readonly name = 'UnsupportedSchemaVersionError';
  readonly found: number;
  readonly supported: number;

  constructor(path: string, found: number, supported: number) {
    super(
      `The notes database at ${path} uses schema version ${found}, but this TNA only knows up to version ${supported}. ` +
        'Update TNA to open it; the file was left untouched.',
    );
    this.found = found;
    this.supported = supported;
  }
}

/** Thrown when the notes database cannot be opened or migrated. `cause` holds the SQLite error. */
export class NoteStoreOpenError extends Error {
  override readonly name = 'NoteStoreOpenError';

  constructor(path: string, cause: unknown) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    super(`Cannot open the notes database at ${path}: ${reason}`, { cause });
  }
}
