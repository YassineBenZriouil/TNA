# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

TNA (Terminal Notes App, package `tna` 2.0.0, binary `tna`) is a full-screen terminal notes app. It is strict TypeScript, ESM only (`"type": "module"`), rendered with Y-TUI (`@ybz/y-tui`, a React 19 terminal renderer), and stores notes locally in SQLite through Node's built-in `node:sqlite` (`DatabaseSync`). It needs Node `>=22.13`, the first 22.x line where `node:sqlite` loads without a flag.

Stack (exact pins in `package.json`):
- Runtime: `react` 19.3.1; `@ybz/y-tui` from `github:YassineBenZriouil/Y-TUI#e0bde8241fd60f931b0f5cd4a023df8715bd2a10` (Y-TUI 0.1.0).
- Dev: `typescript` 6.0.3, `@types/node` 26.6.11, `@types/react` 19.3.3, `eslint` 10.16.0, `@eslint/js` 10.0.1, `typescript-eslint` 8.75.0, `jiti` 2.7.0 (loads `eslint.config.ts`), `tsx` 4.23.15, `vitest` 5.1.2.

**Why Y-TUI comes from git.** `@ybz/y-tui` is not on npm (the `ybz` scope is unverified), so it is pinned to one Y-TUI commit. Installing it runs Y-TUI's own `prepare` (`npm run build`), which is why `allowScripts` in `package.json` allows exactly that pinned spec (plus `esbuild@0.28.2`; `fsevents` is denied). To move to a newer Y-TUI, change the commit hash in both `dependencies` and `allowScripts`.

**Install.** `npm i -g github:YassineBenZriouil/TNA` is broken by an npm bug: the nested git dependency's `prepare` inherits global mode, skips its devDependencies and fails to build. The supported install is:

```bash
git clone https://github.com/YassineBenZriouil/TNA.git && cd TNA
npm install        # also runs prepare -> npm run build
npm i -g .
```

Do not run `npm publish`.

## Commands

```bash
npm install
npm run build        # rm -rf dist && tsc -p tsconfig.build.json (src only -> dist, with .d.ts)
npm run typecheck    # tsc -p tsconfig.json --noEmit over src, tests, eslint.config.ts, vitest.config.ts
npm run lint         # eslint --max-warnings 0 . (strictTypeChecked + stylisticTypeChecked, type-aware)
npm test             # vitest run (tests/**/*.test.{ts,tsx}, node environment)
npx vitest run tests/parse.test.ts               # single file
npx vitest run tests/ui/app.test.tsx -t "theme"  # single test by name
npm run dev          # tsx src/cli.tsx (opens the full-screen app: do not run it yourself, see Testing)
npm start            # node dist/cli.js
```

- The gates are `typecheck`, `lint` (zero warnings) and `test`, plus `build` succeeding. All four must pass before a task is done.
- Lint covers every file, tests and configs included. Prefix unused variables with `_`. Custom rules in `eslint.config.ts`: template expressions allow numbers, `no-unnecessary-condition` allows constant loop conditions, `non-nullable-type-assertion-style` is off.
- `tna --version` / `-v` and `tna --help` / `-h` print and exit without touching `~/.tna`. Any other argument prints usage and exits 2. Without a TTY on stdin and stdout the CLI refuses to start (exit 1).

## Architecture

```
src/
  cli.tsx              entry (#!/usr/bin/env node): args, TTY check, openNoteStore + loadSettings, render(<App/>)
  ui/
    App.tsx            App (props only) -> ThemeProvider -> Boot (BootSequence) | Shell
    themes.ts          THEMES (TNA name -> Y-TUI Theme), nextTheme, resolveThemeName
    format.ts          systemNow, noteTitle ("(NO TITLE)"), relativeTime (NOW/5M/3H/2D/DEC 01), stamp
    components/        Header, Sidebar, NotePane, StatusBar, Footer, Dialogs, TnaBit
  storage/
    index.ts           barrel + openNoteStore({ path? })
    sqlite.ts          SQLite NoteStore, SCHEMA_VERSION, migrate(), BUSY_TIMEOUT_MS
    sqlite-loader.ts   loadSqlite() with the ExperimentalWarning filter
    memory.ts          createMemoryStore(seed?)
    settings.ts        loadSettings / saveSettings, THEME_NAMES, resolveThemeName (legacy aliases)
    permissions.ts     0700 dir / 0600 file handling
    paths.ts           tnaHome(), defaultDbPath(), settingsPath()
    validate.ts        normalizeNoteInput, assertNoteId, createOpenGuard, MAX_* limits
    search.ts          matchesQuery (shared search semantics)
    errors.ts          NoteValidationError, StoreClosedError, UnsupportedSchemaVersionError, NoteStoreOpenError
  commands/parse.ts    parseCommand(line) -> Command union; USAGE strings
  types/               note.ts (Note, NoteInput, NoteStore), settings.ts (ThemeName, Settings)
```

`src/assets/imgs/favicon.ico` is a leftover from TNA 1.x and is not referenced by any code.

**Entry** (`src/cli.tsx`). Reads the version from `../package.json`, opens the store, loads settings, and calls Y-TUI `render(<App store settings onSettingsChange={saveSettings} version />, { theme: THEMES[settings.theme] })`. It awaits `waitUntilExit()` and closes the store in `finally`. Startup errors print one `tna: <message>` line and set exit code 1.

**App is props-only** (`src/ui/App.tsx`). `App` takes `store`, `settings`, `onSettingsChange`, plus optional `version`, `now` (wall clock for dates), `resolveTheme` and `skipBoot`. It never touches files or the database itself, so it renders headlessly with `renderTest` and `createMemoryStore`. Keep it that way: all I/O goes through props.
- `Boot` runs Y-TUI's `BootSequence` (`TNA SYSTEM v<version>`, `ANY KEY TO SKIP`). Reduced motion skips it.
- `Shell` holds the state: mode `browse | command | search`, an overlay (`new | edit | delete | help`), the selection, the live query, the status line and Bit events. A `revision` counter re-reads `store.list()` after each mutation. Store calls go through `guard`, which turns a thrown error into an `ERR: ...` status.
- Browse keys (`useInput`, only active in browse mode with no overlay): `up/k`, `down/j`, `home/g`, `end/G`, `n` new, `e`/`enter` edit, `d`/`delete` delete, `/` search, `:` command bar, `t` cycle theme, `?` help, `q` quit, `escape` clears the search.
- Layout: compact when `rows < 24 || columns < 70` (one-line header). The sidebar is 36, 30, or 40% of the width (min 18) depending on the terminal width. Bit shows at 90+ columns, his speech bubble at 100+.
- The command bar accepts input with or without the leading `:`. Theme changes call `onSettingsChange`; if saving throws, the theme still applies and the status says `ERR: THEME <NAME> NOT SAVED.`

**Components** (`src/ui/components/`):
- `Header`: `BigText` TNA, tagline and subtitle, Bit slot. In compact mode it is a single line.
- `Sidebar`: note rows (id, title, relative time). The selection uses an `active` fill and bold text, with no accent bar. Rows select on click; a `MATCHES n/total` header shows while filtering.
- `NotePane`: an outlined `Card` with a `ScrollView`, or an `EmptyState` (no notes yet, or no match).
- `StatusBar`: the status line, or the `:` / `/` `TextInput`. Esc cancels through `onKeyDown`.
- `Footer`: key hints that drop off on narrow screens, and the `benzriouil.com` credit (the short address, so all nine hints fit at 120 columns; it redirects to `yassine.benzriouil.com`).
- `Dialogs`: `NoteDialog` (Ctrl+S saves, Enter in the title moves to the body), `ConfirmDelete` (`y`/`n`), `HelpOverlay`.
- `TnaBit`: Y-TUI `Mascot`, which reacts happy, sad or surprised, then expires through `useTimeout` (1800 ms, or 2600 ms when sad).

**Storage** (`src/storage/`). `NoteStore` is synchronous: `list`, `get`, `create`, `update`, `remove`, `search`, `close`. Both implementations (SQLite and memory) behave identically and share their behaviour through the same helpers:
- Validation (`validate.ts`): the title is trimmed, may be empty and is at most 200 code points. Content is kept as written, must have a non-whitespace character and is at most 100,000 code points. Ids must be positive safe integers. Bad input throws `NoteValidationError` with `field` and `code`.
- Ids are never reused (`AUTOINCREMENT`; the memory store keeps a counter). Lists are ordered by id ascending.
- Search (`search.ts`) runs in JavaScript, not SQL `LIKE`: NFC-normalised, case-insensitive substring matching on title and content, so `%`, `_` and `\` are literal. A blank query matches everything.
- Every call after `close()` throws `StoreClosedError`. `close()` itself is idempotent.
- Storage never writes to stdout, stderr or the console, even on errors or migrations, because the full-screen UI owns the terminal. `tests/storage/no-output.test.ts` enforces this.
- `openNoteStore({ path })` defaults to `$TNA_HOME/notes.db`. `TNA_HOME` defaults to `~/.tna` when it is unset or blank and is re-read on every call. `':memory:'` is allowed.
- Permissions (`permissions.ts`): the directory is created 0700 and the file is pre-created 0600 before SQLite opens it, because the `-wal`/`-shm` files copy the main file's mode. An existing directory or file is chmod-ed only when it is TNA home; custom locations are never changed.
- Connection order (`sqlite.ts` `openDatabase`): `busy_timeout` (5000 ms), then the schema version check (a newer database is left byte-for-byte untouched), then `journal_mode = WAL`, `foreign_keys = ON`, and the migration. Any failure closes the connection. Errors are `UnsupportedSchemaVersionError` or `NoteStoreOpenError` (which keeps the SQLite error as `cause`).
- `sqlite-loader.ts`: Node 22.13 to 23.x prints an `ExperimentalWarning` on the first load of `node:sqlite`, which would corrupt the screen. Only `import type` from `node:sqlite` is allowed in `src/`, because a value import loads it at link time. `loadSqlite()` loads it once through `process.getBuiltinModule` inside `withSqliteWarningSuppressed`. That wrapper swaps `process.emitWarning` for a filter that drops only that warning and restores the original afterwards. Tests may value-import `node:sqlite` (`tests/fixtures/legacy-schemas.ts` does).

**Command grammar** (`src/commands/parse.ts`). `parseCommand(line)` returns a `Command` union: `new | list | delete | search | theme-list | theme-set | help | quit | empty | error`. Errors carry a message that says what is wrong and includes the usage line.
- `:new "Title" "Body"`. The title ends at its first unescaped closing quote. The body runs to the final closing quote, so it may contain unescaped quotes. Accepted quotes are `"`, `'`, `“ ”` and `‘ ’` (macOS smart quotes). `\"`, `\'` and `\\` are escapes; any other backslash is literal.
- `:list` / `:ls`, `:delete <id>` / `:rm <id>` (id may be bracketed, `[3]`), and the legacy glued forms `:delete3` / `:delete[3]`.
- `:search <text>` / `:find <text>`.
- `:theme`, `:theme list`, and `:theme <name>` (one word).
- Legacy TNA 1.x forms: `:ytui theme list`, `:ytui set theme <name>`, `help`, `tna help`, `exit`, `quit`.
- `:help`, `:q` / `:quit`.
- Theme names pass through as typed. The UI resolves them with `resolveThemeName`.

## Data model and schema versioning

`Note` is `{ id, title, content, createdAt, updatedAt }`. Timestamps are ISO 8601 UTC strings (`YYYY-MM-DDTHH:MM:SS.sssZ`).

The table is `notes(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`. The schema version lives in `PRAGMA user_version`, with `SCHEMA_VERSION = 1`. Migrations live in `sqlite.ts` (`migrate`, `migrateToV1`); there is no separate migrations file.
- Version 0 means unversioned: an empty file, a TNA 1.x table (`body TEXT NOT NULL`, nullable or missing `title`, `DATETIME` `created_at`), a half-migrated table with both `body` and `content`, or a TNA 2.0.0 table created before versioning existed. Fixtures for each are in `tests/fixtures/legacy-schemas.ts`.
- `migrateToV1` adds any missing columns. It fills `content` from `body` only where `content` is empty, converts `DATETIME` values to ISO, fills a missing `created_at` with now and a missing `updated_at` from `created_at`. It never drops a column or a row.
- Legacy tables keep their `body NOT NULL` column, so inserts and updates write `content` to `body` as well (`hasBody`).
- The migration runs inside one `BEGIN IMMEDIATE` transaction, re-reads the version under the lock, and stamps `user_version` in the same transaction. A failure rolls back; if the rollback also fails, both errors are thrown as an `AggregateError`. Re-opening a migrated database changes nothing.
- A database with a newer `user_version` throws `UnsupportedSchemaVersionError` and is never written to.
- To change the schema: bump `SCHEMA_VERSION`, add a `migrateToVn` step inside the same transaction, add a fixture, and test it in `tests/migration.test.ts`.

## Settings and themes

`$TNA_HOME/settings.json` holds `{ "theme": ThemeName }`. `ThemeName` is `dark | light | amber | green`, and the default is `dark`.
- `loadSettings` never throws. A missing, unreadable, malformed or partial file falls back to the defaults field by field.
- `saveSettings` is atomic: it writes a unique 0600 temp file with flag `wx`, then renames it over the target. The directory is 0700. Errors propagate to the caller, and the temp file is removed.
- `src/ui/themes.ts` maps names to Y-TUI themes: `dark` to `ybzDark`, `light` to `ybzLight`, `amber` to `phosphorAmber`, `green` to `phosphorGreen`. `t` cycles in `THEME_NAMES` order.
- `resolveThemeName` (`settings.ts`; `parse.ts` and `themes.ts` re-export it) is trimmed, case-insensitive and Map-based, so `constructor` and other prototype keys are unknown. It maps the TNA 1.x names: `red`, `purple` and `monokai` become `dark`; `yellow` becomes `amber`; `cloud` becomes `light`. These names apply both in the command bar and when reading an old settings file.

## UI rules

- **Y-TUI only.** Build from Y-TUI components and theme tokens (`bg`, `surface`, `recessed`, `active`, `hover`, `border`, `text`, `textSecondary`, `textMuted`, `textGhost`, and so on). Never use hex or raw colours; there are none in `src/`.
- **Black and white.** The YBZ palette is monochrome: no accent colours, gradients or accent bars. Colour appears only when the user picks the Amber or Green phosphor themes.
- **Danger only on delete confirm.** The `danger` button variant appears only in `ConfirmDelete`. Error statuses are bold `text`, not red.
- **Voice.** Retro system voice in caps: `READY.`, `NOTE 3 SAVED.`, `ERR: ...`, `NO NOTES YET. PRESS N.`, `ANY KEY TO SKIP`. Command names and key names stay lowercase (`:new`, `ctrl+s`).
- **Motion.** Use only Y-TUI's clock hooks (`useTimeout`, `useInterval`, `useAnimation`) or components such as `BootSequence` and `Mascot`. Never use raw `setTimeout`, `setInterval` or `Date.now` in the UI. The wall clock for dates comes from the `now` prop (`systemNow` by default).
- **Reduced motion.** Honour `useReducedMotion()`: the boot log is skipped and Bit is not animated. Y-TUI detects it from `YTUI_REDUCED_MOTION` or `NO_MOTION`. Motion that delays content must be skippable (any key skips the boot).
- **No GitHub links in the app UI.** Credit goes to `yassine.benzriouil.com` only: the Footer shows it as `benzriouil.com`, the help dialog in full. `tests/ui/app.test.tsx` asserts this.

## Testing rules

- UI tests use `renderTest` from `@ybz/y-tui/testing` on virtual time: `t.press`, `t.type`, `t.advance(ms)` and `t.lastFrame()`. Use `{ reducedMotion: true }` for the still state. Pass a fixed `now` and use `createMemoryStore(seed)`. Never wait on real time.
- Never touch the real `~/.tna`. Storage tests use `useTempTnaHome(prefix)` from `tests/fixtures/legacy-schemas.ts`, which creates a per-test `mkdtemp` directory, points `TNA_HOME` at it and restores it afterwards. Otherwise use `openNoteStore({ path: ':memory:' })` or `createMemoryStore()`. Contract tests run against both stores with `describe.each`.
- Never launch the app in a real terminal to verify a change. Do not run `npm run dev`, `npm start` or `tna` yourself (`--version` and `--help` are fine). Verify through `renderTest` assertions.
- Screenshots: render with `renderTest`, export with `toSVG`, then rasterize to PNG with Playwright's chromium headless shell (cached under `~/Library/Caches/ms-playwright`). Never use a headed browser or a visible window.

## Rules

- **TypeScript only.** There are zero `.js`, `.jsx`, `.mjs` or `.cjs` files outside `node_modules/` and `dist/`.
  - Strict mode is on, with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax` and `noImplicitOverride`.
  - Declare optional props as `prop?: T | undefined`.
  - Use `import type` for type-only imports.
  - Avoid `any`; use `unknown` and narrow it.
- **Imports.** The project uses NodeNext ESM, so relative imports carry the `.js` suffix, including imports of `.tsx` files (`'./ui/App.js'`).
- **Git.** Work directly on `main` and never create branches or worktrees. Make one commit per task.
- **No email addresses** anywhere: code, docs, commit messages or package metadata.
- **Markdown filenames are uppercase** (`README.md`, `CLAUDE.md`, `docs/*.md`).
- **Do not `npm publish`.**
