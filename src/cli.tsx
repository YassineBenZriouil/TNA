#!/usr/bin/env node
// TEMPORARY minimal REPL. A later stage replaces this with a full-screen Y-TUI app;
// keep it small and plain-text (no colour codes).
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { parseCommand, type Command } from './commands/parse.js';
import { isThemeName, loadSettings, openNoteStore, saveSettings, THEME_NAMES } from './storage/index.js';
import type { Note, NoteStore } from './types/note.js';
import type { Settings } from './types/settings.js';

function readVersion(): string {
  const raw: unknown = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  if (typeof raw === 'object' && raw !== null && 'version' in raw && typeof raw.version === 'string') return raw.version;
  return '0.0.0';
}

const HELP = `Commands:
  :new "Title" "Body"   Create a note
  :list                 List all notes
  :delete <id>          Delete a note by id
  :search <text>        Find notes by title or body
  :theme list           List themes
  :theme <name>         Set the theme
  :help                 Show this help
  :q                    Quit`;

const USAGE = `Usage: tna [--version | --help]

Terminal Notes App. Run without arguments to start the note prompt.
Notes are stored in $TNA_HOME/notes.db (default ~/.tna).

${HELP}`;

function formatNote(note: Note): string {
  return `[${note.id}] ${note.title === '' ? '(No Title)' : note.title}\n    ${note.content}`;
}

function formatNotes(notes: Note[], empty: string): string {
  return notes.length === 0 ? empty : notes.map(formatNote).join('\n\n');
}

/** Executes one command. Returns the text to print, or null to quit. */
function run(command: Command, store: NoteStore, settings: Settings): string | null {
  switch (command.kind) {
    case 'empty':
      return '';
    case 'new': {
      const note = store.create({ title: command.title, content: command.content });
      return `Note [${note.id}] "${note.title}" added.`;
    }
    case 'list':
      return formatNotes(store.list(), 'No notes yet.');
    case 'delete':
      return store.remove(command.id) ? `Note ${command.id} deleted.` : `No note with id ${command.id}.`;
    case 'search':
      return formatNotes(store.search(command.query), `No notes match "${command.query}".`);
    case 'theme-list':
      return `Themes: ${THEME_NAMES.join(', ')} (current: ${settings.theme})`;
    case 'theme-set': {
      if (!isThemeName(command.name)) return `Unknown theme: ${command.name}. Themes: ${THEME_NAMES.join(', ')}`;
      settings.theme = command.name;
      saveSettings(settings);
      return `Theme set to ${command.name}.`;
    }
    case 'help':
      return HELP;
    case 'quit':
      return null;
    case 'error':
      return command.message;
  }
}

async function repl(): Promise<void> {
  const store = openNoteStore();
  const settings = loadSettings();
  const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: 'tna> ' });
  console.log(`TNA ${readVersion()} - type :help for commands, :q to quit.`);
  rl.prompt();
  try {
    for await (const line of rl) {
      let output: string | null;
      try {
        output = run(parseCommand(line), store, settings);
      } catch (error) {
        output = `Error: ${error instanceof Error ? error.message : String(error)}`;
      }
      if (output === null) break;
      if (output !== '') console.log(output);
      rl.prompt();
    }
  } finally {
    rl.close();
    store.close();
  }
  console.log('Goodbye!');
}

function main(argv: string[]): void {
  const [arg] = argv;
  if (arg === '--version' || arg === '-v') {
    console.log(readVersion());
    return;
  }
  if (arg === '--help' || arg === '-h') {
    console.log(USAGE);
    return;
  }
  if (arg !== undefined) {
    console.error(`Unknown argument: ${arg}\n\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  repl().catch((error: unknown) => {
    console.error(`tna: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}

main(process.argv.slice(2));
