import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSqliteExperimentalWarning, loadSqlite, withSqliteWarningSuppressed } from '../src/storage/sqlite-loader.js';

// Node 22.13-23.x emit this on the first load of node:sqlite. Newer Node versions are silent,
// so the filter is exercised by emitting the same warning by hand.
const SQLITE_WARNING = 'SQLite is an experimental feature and might change at any time';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('node:sqlite warning suppression', () => {
  it('recognises only the sqlite ExperimentalWarning', () => {
    expect(isSqliteExperimentalWarning(SQLITE_WARNING, ['ExperimentalWarning'])).toBe(true);
    expect(isSqliteExperimentalWarning(SQLITE_WARNING, [{ type: 'ExperimentalWarning' }])).toBe(true);
    expect(isSqliteExperimentalWarning('Fetch is experimental', ['ExperimentalWarning'])).toBe(false);
    expect(isSqliteExperimentalWarning(SQLITE_WARNING, ['DeprecationWarning'])).toBe(false);
  });

  it('drops the sqlite warning, forwards others, and restores process.emitWarning', () => {
    const seen: string[] = [];
    const spy = vi.spyOn(process, 'emitWarning').mockImplementation((warning: string | Error) => {
      seen.push(typeof warning === 'string' ? warning : warning.message);
    });
    const result = withSqliteWarningSuppressed(() => {
      process.emitWarning(SQLITE_WARNING, 'ExperimentalWarning');
      process.emitWarning('something else', 'Warning');
      return 42;
    });
    expect(result).toBe(42);
    expect(seen).toEqual(['something else']);
    expect(() =>
      withSqliteWarningSuppressed(() => {
        throw new Error('boom');
      }),
    ).toThrow('boom');
    // Outside the wrapper the original (spied) emitWarning is back and nothing is filtered.
    process.emitWarning(SQLITE_WARNING, 'ExperimentalWarning');
    expect(seen).toEqual(['something else', SQLITE_WARNING]);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('loads node:sqlite synchronously', () => {
    expect(typeof loadSqlite().DatabaseSync).toBe('function');
  });
});
