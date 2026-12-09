#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { render } from '@ybz/y-tui';
import { loadSettings, openNoteStore, saveSettings } from './storage/index.js';
import { App } from './ui/App.js';
import { THEMES } from './ui/themes.js';

function readVersion(): string {
  const raw: unknown = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  if (typeof raw === 'object' && raw !== null && 'version' in raw && typeof raw.version === 'string') return raw.version;
  return '0.0.0';
}

const USAGE = `Usage: tna [--version | --help]

Terminal Notes App. Run without arguments to open the full-screen notes app.
Notes are stored in $TNA_HOME/notes.db (default ~/.tna).

Keys:
  up/down, j/k   Move            n   New note       e   Edit note
  d              Delete note     /   Search         t   Cycle theme
  :              Command bar     ?   Help           q   Quit

Commands (in the : bar):
  :new "Title" "Body"   Create a note
  :list                 Show all notes
  :delete <id>          Delete a note by id
  :search <text>        Find notes by title or body
  :theme list           List themes (dark, light, amber, green)
  :theme <name>         Set the theme
  :help                 Show help
  :q                    Quit

Set YTUI_REDUCED_MOTION=1 or NO_MOTION=1 to turn off animation.`;

async function startApp(): Promise<void> {
  // Typed as always-true, but undefined when piped or redirected.
  const isTTY = (stream: { isTTY?: boolean | undefined }): boolean => stream.isTTY === true;
  if (!isTTY(process.stdout) || !isTTY(process.stdin)) {
    console.error('tna: needs an interactive terminal (TTY). Run `tna --help` for usage.');
    process.exitCode = 1;
    return;
  }
  const store = openNoteStore();
  try {
    const settings = loadSettings();
    const app = render(
      <App
        store={store}
        settings={settings}
        onSettingsChange={(next) => {
          saveSettings(next);
        }}
        version={readVersion()}
      />,
      { theme: THEMES[settings.theme] },
    );
    await app.waitUntilExit();
  } finally {
    store.close();
  }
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
  startApp().catch((error: unknown) => {
    console.error(`tna: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}

main(process.argv.slice(2));
