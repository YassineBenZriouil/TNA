<div align="center">

<img src="docs/media/icon.png" alt="TNA icon: Bit, a small block-glyph CRT, on a black rounded square" width="112" height="112" />

# TNA

**Quick notes in your terminal, kept on your own machine.**

TNA (Terminal Notes App) is a full-screen notes app that boots like an old workstation: a list of notes on the left, the open note on the right, live search, a `:` command bar and a small CRT called Bit who reacts when you save.

<p>
  <img alt="React 19 and TypeScript" src="https://img.shields.io/badge/React_19-TypeScript-111111?style=flat-square" />
  <img alt="Rendered with Y-TUI" src="https://img.shields.io/badge/renderer-Y--TUI-111111?style=flat-square" />
  <img alt="Storage in node:sqlite" src="https://img.shields.io/badge/storage-node:sqlite-111111?style=flat-square" />
  <img alt="Node 22.13 or later" src="https://img.shields.io/badge/node-%E2%89%A5_22.13-111111?style=flat-square" />
  <img alt="Dark and light, plus amber and green phosphor" src="https://img.shields.io/badge/dark_%26_light-+_amber_%26_green-111111?style=flat-square" />
  <img alt="100% local, no network" src="https://img.shields.io/badge/100%25_local-no_network-1d1d1f?style=flat-square" />
</p>

<p>
  <a href="https://y-tui.benzriouil.com"><b>Website</b></a> ·
  <a href="#highlights">Highlights</a> ·
  <a href="#features">Features</a> ·
  <a href="#see-it-in-action">See it in action</a> ·
  <a href="#install">Install</a> ·
  <a href="#keys-and-commands">Keys and commands</a> ·
  <a href="#your-data">Your data</a> ·
  <a href="#themes">Themes</a> ·
  <a href="#development">Development</a> ·
  <a href="#architecture">Architecture</a>
</p>

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/home-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="docs/media/home-light.png" />
  <img src="docs/media/home-dark.png" alt="TNA in a terminal window: the big TNA title and Bit in the header, five notes in the sidebar with Release checklist selected, and its five steps open on the right" width="100%" />
</picture>

</div>

<br />

```text
TNA SYSTEM v2.0.0
TERMINAL NOTES · Y-TUI

MEMORY CHECK 640K OK
> LOADING MODULES…
  STORAGE ..................... OK
  NOTES .................. 5 FOUND
  THEME ....................... OK
  COMMAND BAR ................. OK
  BIT ...................... AWAKE

READY.
█
```

Type `tna`, and about a second of boot log later you are in your notes. Move with the arrow keys or `j`/`k`, press `n` to write something down, `/` to find it again, and `q` to get back to your shell. Everything lives in one SQLite file in your home folder. Nothing is ever sent anywhere.

<br />

## Highlights

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>A real app, not a prompt</h3>
      A full-screen layout with a note list, a reading pane, a status line and key hints. It works with the keyboard and the mouse, and adapts to small terminals with a compact one-line header.
    </td>
    <td width="50%" valign="top">
      <h3>Find it as you type</h3>
      Press <code>/</code> and the list filters on every key, across titles and note bodies. Enter keeps the filter, Esc clears it.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>Your old commands still work</h3>
      The <code>:</code> bar takes the commands from TNA 1.x, including <code>:new "Title" "Body"</code>, <code>:delete[3]</code> and <code>:ytui set theme green</code>, alongside the new keys.
    </td>
    <td valign="top">
      <h3>Local and private</h3>
      Notes are stored in <code>~/.tna/notes.db</code>, readable only by you. TNA makes no network requests at all.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>Upgrades your old notes</h3>
      A database from TNA 1.x is migrated in place the first time you open it, in one transaction, without dropping a single row.
    </td>
    <td valign="top">
      <h3>Meet Bit</h3>
      A tiny CRT in the header. He blinks while idle, looks happy when a note is saved, surprised when one is deleted and sad when something goes wrong.
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <h3>Black and white, or phosphor</h3>
      Dark and Light follow the YBZ black-and-white palette. For the full 80s look, switch to Amber or Green phosphor. Press <code>t</code> to cycle; your choice is remembered.
    </td>
  </tr>
</table>

<br />

## Features

### Notes

- **Write** a note with `n`: a dialog with a title and a multi-line body. `ctrl+s` saves, Esc cancels.
- **Edit** the selected note with `e` or Enter.
- **Delete** with `d`, then confirm with `y` (or keep it with `n`). This is the only place TNA uses red.
- **Untitled notes** are fine: the title may be empty, the body may not. Titles hold up to 200 characters, bodies up to 100,000.
- **Relative times** in the list (`NOW`, `12M`, `3H`, `2D`, then the date) and the full creation stamp in the reading pane.

### Finding things

- **Live search** with `/`, matching titles and bodies, case-insensitive, with `%`, `_` and `\` taken literally.
- **`:search <text>`** from the command bar does the same and keeps the filter.
- **Jump** to the first or last note with `g` and `G`.

### The terminal side

- **Boot log** on launch. Any key skips it.
- **Reduced motion.** Set `YTUI_REDUCED_MOTION=1` or `NO_MOTION=1` and the boot log is skipped and Bit stands still.
- **Mouse.** Click a note in the list to open it.
- **Clean exits.** `q`, `:q` or Ctrl+C restore your terminal exactly as it was.
- **`tna --version`** and **`tna --help`** print and exit without touching your notes.

<br />

## See it in action

<img src="docs/media/demo.gif" alt="TNA boots, the selection moves down the list, a search for book narrows it to one note, a new note called Dentist is typed and saved while Bit smiles, then the theme cycles through light, amber and green" width="100%" />

<sub>Boot, browse, search, write a note, save it, then cycle the themes. Also as <a href="docs/media/demo.mp4">demo.mp4</a>. Screenshots use sample notes.</sub>

<br />
<br />

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/media/search-dark.png" />
        <source media="(prefers-color-scheme: light)" srcset="docs/media/search-light.png" />
        <img src="docs/media/search-dark.png" alt="Live search: the search field at the bottom reads book, the sidebar shows MATCHES 1/5 with only Book list, and the book list is open on the right" width="100%" />
      </picture>
      <br /><b>Search.</b> The list filters as you type.
    </td>
    <td width="50%" align="center" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/media/new-note-dark.png" />
        <source media="(prefers-color-scheme: light)" srcset="docs/media/new-note-light.png" />
        <img src="docs/media/new-note-dark.png" alt="The NEW NOTE dialog over a dimmed app, with the title Dentist, a one-line body, and ctrl+s SAVE, esc CANCEL hints" width="100%" />
      </picture>
      <br /><b>New note.</b> Title, body, <code>ctrl+s</code> to save.
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/media/help-dark.png" />
        <source media="(prefers-color-scheme: light)" srcset="docs/media/help-light.png" />
        <img src="docs/media/help-dark.png" alt="The HELP overlay listing every key on the left and every command on the right" width="100%" />
      </picture>
      <br /><b>Help.</b> Every key and command, one <code>?</code> away.
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/boot-dark.png" alt="The boot log: TNA SYSTEM v2.0.0, a memory check, modules loading with OK, 5 notes found, Bit awake, then READY. and a block cursor" width="100%" />
      <br /><b>Boot.</b> A short power-on log. Any key skips it.
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/amber.png" alt="TNA in the amber phosphor theme: every text, border and surface in shades of amber on black, Standup notes open" width="100%" />
      <br /><b>Amber phosphor.</b> <code>:theme amber</code>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/green.png" alt="TNA in the green phosphor theme: everything in shades of green on black, Book list open" width="100%" />
      <br /><b>Green phosphor.</b> <code>:theme green</code>
    </td>
  </tr>
</table>

<br />

## Install

TNA needs **Node.js 22.13 or later** (the first 22.x release where the built-in `node:sqlite` works without a flag). Check with `node -v`.

TNA is built on Y-TUI: read more on the website, [y-tui.benzriouil.com](https://y-tui.benzriouil.com).

```bash
git clone https://github.com/YassineBenZriouil/TNA.git && cd TNA && npm install && npm i -g .
```

`npm install` also builds the app. Then, from any terminal:

```bash
tna
```

A one-line `npm i -g github:YassineBenZriouil/TNA` is not supported yet, so install from a clone as above. To update, run `git pull && npm install && npm i -g .` in the clone. To remove it, `npm rm -g tna` (your notes stay in `~/.tna`).

<br />

## Keys and commands

### Keys

| Key | What it does |
| --- | --- |
| `↑` `↓` or `j` `k` | Move through the list |
| `g` / `G` (or Home / End) | First / last note |
| `n` | New note |
| `e` or Enter | Edit the selected note |
| `d` or Delete | Delete the selected note (asks first: `y` / `n`) |
| `/` | Search, live (Enter keeps the filter, Esc clears it) |
| Esc | Clear the search |
| `:` | Open the command bar |
| `t` | Cycle the theme: Dark, Light, Amber, Green |
| `?` | Help |
| `q` | Quit |

In the note dialog: Enter in the title moves to the body, Enter in the body adds a line, `ctrl+s` saves and Esc cancels.

### `:` commands

The command bar accepts each command with or without the leading `:`.

| Command | What it does |
| --- | --- |
| `:new "Title" "Body"` | Create a note. Straight or smart quotes both work; `\"` escapes a quote inside. |
| `:list` (or `:ls`) | Clear any filter and show all notes |
| `:delete <id>` (or `:rm <id>`) | Delete a note by id. `:delete 3`, `:delete [3]`, `:delete[3]` and `:delete3` all work. |
| `:search <text>` (or `:find <text>`) | Filter notes by title or body |
| `:theme list` (or `:theme`) | Show the themes and the current one |
| `:theme <name>` | Set the theme: `dark`, `light`, `amber` or `green` |
| `:ytui theme list` | TNA 1.x form of `:theme list` |
| `:ytui set theme <name>` | TNA 1.x form of `:theme <name>` |
| `:help` (also `help`, `tna help`) | Help |
| `:q` (also `:quit`, `exit`, `quit`) | Quit |

The TNA 1.x theme names still work and map to the closest theme: `red`, `purple` and `monokai` give Dark, `yellow` gives Amber and `cloud` gives Light.

<br />

## Your data

- **100% local.** TNA has no network code. It makes no requests, sends no telemetry and needs no account.
- **One file.** Notes are stored in `~/.tna/notes.db`, a SQLite database (WAL mode, so a crash mid-write can't corrupt it). The theme is saved in `~/.tna/settings.json`.
- **Owner-only.** The `~/.tna` folder is created as `0700` and both files as `0600`, so other users on the machine can't read them.
- **Somewhere else.** Set `TNA_HOME` to keep the data in another folder, for example `TNA_HOME=~/notes/tna tna`. A custom folder's existing permissions are never changed.
- **Safe upgrades.** The schema is versioned. Notes from TNA 1.x are migrated in place on first open, inside a single transaction that never drops a column or a row. A database written by a newer TNA is left untouched rather than downgraded.
- **Yours to read.** It's plain SQLite: `sqlite3 ~/.tna/notes.db 'select id, title from notes'`.

<br />

## Themes

| Theme | Look |
| --- | --- |
| `dark` (default) | YBZ dark: black and white |
| `light` | YBZ light: the same in black on white |
| `amber` | P3 amber phosphor on black |
| `green` | P1 green phosphor on black |

Press `t` to cycle, or use `:theme <name>`. The choice is saved and comes back next time. If it can't be saved, the theme still applies and the status line says so.

<br />

## Development

```bash
npm install          # also builds dist/
npm run dev          # run from source with tsx (opens the full-screen app)
npm run build        # compile src/ to dist/
npm start            # run the built app
npm run typecheck    # tsc --noEmit over src, tests and configs
npm run lint         # eslint, type-aware, zero warnings
npm test             # vitest
```

The UI is tested headlessly with Y-TUI's `renderTest` on virtual time, so tests and the screenshots in this README never open a terminal window. Storage tests run against both the SQLite store and the in-memory store, and never touch the real `~/.tna`.

<br />

## Architecture

```
 tna (src/cli.tsx)
   │  args, TTY check, open store, load settings
   ▼
 Y-TUI render(<App />)  ── React 19 → yoga layout → diffed terminal cells
   │
   ├─ Boot     BootSequence log, any key skips
   └─ Shell    list · reading pane · status / : bar / search · footer · Bit
         │
         ▼  NoteStore (sync: list, get, create, update, remove, search)
 storage/ ── node:sqlite DatabaseSync ── ~/.tna/notes.db (0600, WAL, user_version)
          └─ settings.json (atomic write, 0600)
```

`App` takes everything it needs as props (store, settings, a clock) and does no I/O itself, which is what lets it render headlessly in tests and screenshots with an in-memory store.

### Data model

A note is `{ id, title, content, createdAt, updatedAt }`, with ISO 8601 UTC timestamps. The table is `notes(id INTEGER PRIMARY KEY AUTOINCREMENT, title, content, created_at, updated_at)`, versioned through `PRAGMA user_version` (currently `1`). Ids are never reused. TNA 1.x tables keep their old `body` column, which TNA keeps writing so nothing breaks.

### Project structure

```
src/
  cli.tsx                entry point and argument handling
  ui/
    App.tsx              Boot and Shell: state, keys, commands
    themes.ts            theme names → Y-TUI themes
    format.ts            relative times and date stamps
    components/          Header, Sidebar, NotePane, StatusBar, Footer, Dialogs, TnaBit
  commands/parse.ts      the : command grammar (new and legacy forms)
  storage/
    sqlite.ts            SQLite store, schema version, migration
    sqlite-loader.ts     loads node:sqlite without its ExperimentalWarning
    memory.ts            in-memory store (tests, screenshots)
    settings.ts          settings.json, theme names and 1.x aliases
    permissions.ts       0700 folder / 0600 files
    paths.ts             TNA_HOME, notes.db, settings.json
    validate.ts          note limits and checks
    search.ts            shared search rules
    errors.ts            typed storage errors
  types/                 Note, NoteStore, Settings
tests/                   vitest: parser, storage contract, migration, settings, UI
```

<br />

## Tech stack

- **TypeScript** 6.0, strict, ESM only
- **React** 19.3
- **[Y-TUI](https://github.com/YassineBenZriouil/Y-TUI)** (`@ybz/y-tui`) for rendering, layout, input, themes, the boot log and Bit, pinned to a commit
- **node:sqlite** (`DatabaseSync`), built into Node 22.13+, so there is no native database dependency
- **Vitest** 5.1, **ESLint** 10 with `typescript-eslint` 8.75, **tsx** 4.23

<br />

## Credits

Built on [Y-TUI](https://github.com/YassineBenZriouil/Y-TUI), which supplies the renderer, the components, the YBZ and phosphor themes, the boot sequence and Bit.

<br />

## License

ISC, as declared in `package.json`. © Yassine Ben Zriouil.

<br />

## Author

Made by **Yassine Ben Zriouil**: [yassine.benzriouil.com](https://yassine.benzriouil.com) · [GitHub @YassineBenZriouil](https://github.com/YassineBenZriouil)

---

<div align="center"><sub>Made with care by <a href="https://yassine.benzriouil.com">YBZ</a>.</sub></div>
