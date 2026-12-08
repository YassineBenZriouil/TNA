// Loads node:sqlite without letting Node print its ExperimentalWarning.
//
// On some Node versions (22.13 - 23.x) the first load of `node:sqlite` calls
// process.emitWarning('SQLite is an experimental feature ...', 'ExperimentalWarning'),
// which Node's default handler writes to stderr. Stray stderr output corrupts a
// full-screen terminal UI, so this module:
//   1. only ever uses `import type` for node:sqlite (a value import would load the
//      module at link time, before any filter could exist);
//   2. loads the module synchronously via process.getBuiltinModule inside
//      withSqliteWarningSuppressed(), which swaps process.emitWarning for a filter that
//      drops exactly that one warning and forwards every other warning unchanged;
//   3. restores the original process.emitWarning immediately afterwards.
import type * as Sqlite from 'node:sqlite';

export type SqliteModule = typeof Sqlite;

type EmitWarning = typeof process.emitWarning;

function warningType(warning: string | Error, rest: unknown[]): string | undefined {
  const [typeOrOptions] = rest;
  if (typeof typeOrOptions === 'string') return typeOrOptions;
  if (typeof typeOrOptions === 'object' && typeOrOptions !== null && 'type' in typeOrOptions) {
    const { type } = typeOrOptions;
    return typeof type === 'string' ? type : undefined;
  }
  return warning instanceof Error ? warning.name : undefined;
}

export function isSqliteExperimentalWarning(warning: string | Error, rest: unknown[] = []): boolean {
  const message = typeof warning === 'string' ? warning : warning.message;
  return warningType(warning, rest) === 'ExperimentalWarning' && /sqlite/i.test(message);
}

/** Runs `fn` with the node:sqlite ExperimentalWarning filtered out; all other warnings pass through. */
export function withSqliteWarningSuppressed<T>(fn: () => T): T {
  // Captured unbound on purpose so the exact original function is restored; it is
  // always invoked with `process` as the receiver below.
  // eslint-disable-next-line @typescript-eslint/unbound-method
  const original: EmitWarning = process.emitWarning;
  const filtered = function (this: unknown, warning: string | Error, ...rest: unknown[]): void {
    if (isSqliteExperimentalWarning(warning, rest)) return;
    (original as (...args: unknown[]) => void).call(process, warning, ...rest);
  };
  process.emitWarning = filtered;
  try {
    return fn();
  } finally {
    process.emitWarning = original;
  }
}

let cached: SqliteModule | undefined;

/** Synchronously loads node:sqlite (once) without printing its ExperimentalWarning. */
export function loadSqlite(): SqliteModule {
  cached ??= withSqliteWarningSuppressed(() => process.getBuiltinModule('node:sqlite'));
  return cached;
}
