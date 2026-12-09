import { chmodSync, closeSync, existsSync, mkdirSync, openSync } from 'node:fs';
import { resolve } from 'node:path';
import { tnaHome } from './paths.js';

/** Notes are private: TNA's directory is owner-only. */
export const PRIVATE_DIR_MODE = 0o700;
/** Notes database and settings file: owner read/write only. */
export const PRIVATE_FILE_MODE = 0o600;

/** True when `dir` is the TNA home directory, which TNA owns and may tighten. */
export function isTnaHome(dir: string): boolean {
  return resolve(dir) === resolve(tnaHome());
}

/**
 * Creates `dir` (and parents) as 0700. Directories that already existed are only chmod-ed when `dir` is
 * the TNA home: a custom location such as /tmp must never have its permissions changed.
 */
export function ensurePrivateDir(dir: string): void {
  mkdirSync(dir, { recursive: true, mode: PRIVATE_DIR_MODE });
  if (isTnaHome(dir)) chmodSync(dir, PRIVATE_DIR_MODE);
}

/**
 * Makes sure `file` exists with mode 0600 before SQLite opens it (SQLite would create it as 0644, and its
 * -wal/-shm files copy the main file's mode). An existing file is tightened only when it lives in TNA home.
 */
export function ensurePrivateFile(file: string, ownedDir: boolean): void {
  if (!existsSync(file)) {
    // 'a' creates the file if missing and never truncates, so a concurrent creator is harmless.
    closeSync(openSync(file, 'a', PRIVATE_FILE_MODE));
    chmodSync(file, PRIVATE_FILE_MODE);
    return;
  }
  if (ownedDir) chmodSync(file, PRIVATE_FILE_MODE);
}
