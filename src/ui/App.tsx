import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  BootSequence,
  Box,
  Text,
  ThemeProvider,
  useApp,
  useInput,
  useTerminalSize,
  type BootLine,
  type MascotMood,
} from '@ybz/y-tui';
import { parseCommand, type Command } from '../commands/parse.js';
import { THEME_NAMES } from '../storage/index.js';
import type { Note, NoteInput, NoteStore } from '../types/note.js';
import type { Settings, ThemeName } from '../types/settings.js';
import { ConfirmDelete, HelpOverlay, NoteDialog } from './components/Dialogs.js';
import { Footer } from './components/Footer.js';
import { Header } from './components/Header.js';
import { NotePane } from './components/NotePane.js';
import { Sidebar } from './components/Sidebar.js';
import { StatusBar, type Status, type Tone } from './components/StatusBar.js';
import { TnaBit, type BitEvent } from './components/TnaBit.js';
import { systemNow } from './format.js';
import { THEMES, nextTheme, resolveThemeName } from './themes.js';

export interface AppProps {
  store: NoteStore;
  settings: Settings;
  /** Called with the new settings whenever the theme changes; the caller persists them. */
  onSettingsChange: (settings: Settings) => void;
  /** Shown in the boot log and help. */
  version?: string | undefined;
  /** Wall clock for relative dates. Tests and screenshots pass a fixed one. */
  now?: (() => Date) | undefined;
  /** Maps a typed theme name to a TNA theme (seam for legacy names). */
  resolveTheme?: ((name: string) => ThemeName | undefined) | undefined;
  /** Start past the boot log. */
  skipBoot?: boolean | undefined;
}

type Mode = 'browse' | 'command' | 'search';
type Overlay =
  | { kind: 'none' }
  | { kind: 'new' }
  | { kind: 'edit'; note: Note }
  | { kind: 'delete'; note: Note }
  | { kind: 'help' };

const READY: Status = { text: 'READY.', tone: 'info' };

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 'S'}`;

function Shell({
  store,
  theme,
  setTheme,
  version,
  now,
  resolveTheme,
}: {
  store: NoteStore;
  theme: ThemeName;
  setTheme: (name: ThemeName) => string | null;
  version: string;
  now: () => Date;
  resolveTheme: (name: string) => ThemeName | undefined;
}): ReactNode {
  const { exit } = useApp();
  const { columns, rows } = useTerminalSize();
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode>('browse');
  const [command, setCommand] = useState('');
  const [overlay, setOverlay] = useState<Overlay>({ kind: 'none' });
  const [selectedId, setSelectedId] = useState<number | undefined>(undefined);
  const [status, setStatus] = useState<Status>(READY);
  const [bitEvent, setBitEvent] = useState<BitEvent | null>(null);

  const say = useCallback((text: string, tone: Tone = 'info', mood?: MascotMood) => {
    setStatus({ text, tone });
    if (mood !== undefined) setBitEvent((e) => ({ id: (e?.id ?? 0) + 1, mood, line: text }));
  }, []);

  // `revision` re-reads the store after every mutation.
  const all = useMemo(() => store.list(), [store, revision]);
  const notes = useMemo(() => (query === '' ? all : store.search(query)), [store, all, query]);
  const selected = notes.find((n) => n.id === selectedId) ?? notes[0];
  const index = selected === undefined ? -1 : notes.indexOf(selected);
  const clock = now();

  const refresh = (): void => {
    setRevision((r) => r + 1);
  };

  /** Runs a store mutation, turning a thrown error into an ERR status. */
  const guard = (fn: () => void): void => {
    try {
      fn();
    } catch (error) {
      say(`ERR: ${(error instanceof Error ? error.message : String(error)).toUpperCase()}`, 'error', 'sad');
    }
  };

  const createNote = (input: NoteInput): void => {
    guard(() => {
      const note = store.create(input);
      setQuery('');
      setSelectedId(note.id);
      refresh();
      say(`NOTE ${note.id} SAVED.`, 'ok', 'happy');
    });
  };

  const updateNote = (id: number, input: NoteInput): void => {
    guard(() => {
      const note = store.update(id, input);
      refresh();
      if (note === undefined) say(`ERR: NO NOTE WITH ID ${id}`, 'error', 'sad');
      else say(`NOTE ${id} SAVED.`, 'ok', 'happy');
    });
  };

  const deleteNote = (id: number): void => {
    guard(() => {
      // Select the neighbour that takes the deleted row's place.
      const at = notes.findIndex((n) => n.id === id);
      const neighbour = notes[at + 1] ?? notes[at - 1];
      if (!store.remove(id)) {
        say(`ERR: NO NOTE WITH ID ${id}`, 'error', 'sad');
        return;
      }
      if (selected?.id === id) setSelectedId(neighbour?.id);
      refresh();
      say(`NOTE ${id} DELETED.`, 'ok', 'surprised');
    });
  };

  const applyTheme = (name: ThemeName): void => {
    const err = setTheme(name);
    if (err === null) say(`THEME: ${name.toUpperCase()}.`, 'ok');
    else say(err, 'error', 'sad');
  };

  const run = (cmd: Command): void => {
    switch (cmd.kind) {
      case 'empty':
        setStatus(READY);
        return;
      case 'new':
        createNote({ title: cmd.title, content: cmd.content });
        return;
      case 'list':
        setQuery('');
        say(`${plural(all.length, 'NOTE')}.`);
        return;
      case 'delete':
        deleteNote(cmd.id);
        return;
      case 'search': {
        const found = store.search(cmd.query);
        setQuery(cmd.query);
        say(found.length === 0 ? `NO MATCH FOR "${cmd.query}".` : `${plural(found.length, 'MATCH')}. ESC CLEARS.`);
        return;
      }
      case 'theme-list':
        say(`THEMES: ${THEME_NAMES.join(' ').toUpperCase()} · NOW ${theme.toUpperCase()}`);
        return;
      case 'theme-set': {
        const name = resolveTheme(cmd.name);
        if (name === undefined) say(`ERR: UNKNOWN THEME "${cmd.name}". TRY :theme list`, 'error', 'sad');
        else applyTheme(name);
        return;
      }
      case 'help':
        setOverlay({ kind: 'help' });
        return;
      case 'quit':
        exit();
        return;
      case 'error':
        say(`ERR: ${cmd.message}`, 'error', 'sad');
        return;
    }
  };

  const move = (to: number): void => {
    const note = notes[Math.max(0, Math.min(notes.length - 1, to))];
    if (note !== undefined) setSelectedId(note.id);
  };

  useInput(
    (e) => {
      if (e.ctrl || e.meta) return;
      switch (e.key) {
        case 'up':
        case 'k':
          move(index - 1);
          break;
        case 'down':
        case 'j':
          move(index + 1);
          break;
        case 'home':
        case 'g':
          move(0);
          break;
        case 'end':
        case 'G':
          move(notes.length - 1);
          break;
        case 'n':
          setOverlay({ kind: 'new' });
          break;
        case 'e':
        case 'enter':
          if (selected === undefined) say('ERR: NOTHING TO EDIT. PRESS N.', 'error', 'sad');
          else setOverlay({ kind: 'edit', note: selected });
          break;
        case 'd':
        case 'delete':
          if (selected === undefined) say('ERR: NOTHING TO DELETE.', 'error', 'sad');
          else setOverlay({ kind: 'delete', note: selected });
          break;
        case '/':
          setMode('search');
          break;
        case ':':
          setCommand('');
          setMode('command');
          break;
        case 't':
          applyTheme(nextTheme(theme));
          break;
        case '?':
          setOverlay({ kind: 'help' });
          break;
        case 'q':
          exit();
          break;
        case 'escape':
          if (query !== '') {
            setQuery('');
            setStatus(READY);
          }
          break;
        default:
          return;
      }
      e.stopPropagation();
    },
    { isActive: mode === 'browse' && overlay.kind === 'none' },
  );

  const closeOverlay = (): void => {
    setOverlay({ kind: 'none' });
  };

  const compact = rows < 24 || columns < 70;
  const headerHeight = compact ? 1 : 5;
  const bodyHeight = Math.max(1, rows - headerHeight - 2);
  const sidebarWidth = columns >= 110 ? 36 : columns >= 80 ? 30 : Math.max(18, Math.floor(columns * 0.4));
  const idleLine = all.length === 0 ? 'NO NOTES YET. PRESS N.' : `READY. ${plural(all.length, 'NOTE')}.`;
  const bitLine = bitEvent?.line ?? idleLine;

  return (
    <Box flexDirection="column" width="100%" height="100%" bg="bg" color="text">
      <Header
        compact={compact}
        subtitle={`${plural(all.length, 'NOTE')} · STORED LOCALLY`}
        status={bitLine}
        bit={columns >= 90 ? <TnaBit event={bitEvent} idleLine={idleLine} showBubble={columns >= 100} /> : null}
      />
      <Box flexGrow={1} flexShrink={1} minHeight={0}>
        <Sidebar
          notes={notes}
          total={all.length}
          query={query}
          selectedId={selected?.id}
          width={sidebarWidth}
          height={bodyHeight}
          now={clock}
          onSelect={setSelectedId}
        />
        <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
          <NotePane note={selected} empty={all.length === 0} query={query} now={clock} />
        </Box>
      </Box>
      <StatusBar
        mode={mode}
        status={status}
        right={`${theme.toUpperCase()} · ${plural(all.length, 'NOTE')}`}
        command={command}
        onCommandChange={setCommand}
        onCommandSubmit={(value) => {
          setMode('browse');
          setCommand('');
          // The bar shows ':' itself; accept input typed with or without it.
          const line = value.trim();
          const parsed = parseCommand(line === '' || line.startsWith(':') || /^(help|exit|quit|tna)\b/.test(line) ? line : `:${line}`);
          run(parsed);
        }}
        query={query}
        onQueryChange={setQuery}
        onQuerySubmit={() => {
          setMode('browse');
          if (query !== '') say(notes.length === 0 ? `NO MATCH FOR "${query}".` : `${plural(notes.length, 'MATCH')}. ESC CLEARS.`);
        }}
        onCancel={() => {
          if (mode === 'search') {
            setQuery('');
            setStatus(READY);
          }
          setMode('browse');
        }}
      />
      <Footer columns={columns} />
      {overlay.kind === 'new' ? (
        <NoteDialog
          onCancel={closeOverlay}
          onSave={(input) => {
            closeOverlay();
            createNote(input);
          }}
        />
      ) : overlay.kind === 'edit' ? (
        <NoteDialog
          note={overlay.note}
          onCancel={closeOverlay}
          onSave={(input) => {
            closeOverlay();
            updateNote(overlay.note.id, input);
          }}
        />
      ) : overlay.kind === 'delete' ? (
        <ConfirmDelete
          note={overlay.note}
          onCancel={() => {
            closeOverlay();
            setStatus({ text: 'KEPT.', tone: 'info' });
          }}
          onConfirm={() => {
            closeOverlay();
            deleteNote(overlay.note.id);
          }}
        />
      ) : overlay.kind === 'help' ? (
        <HelpOverlay version={version} onClose={closeOverlay} />
      ) : null}
    </Box>
  );
}

function Boot({ version, count, onDone }: { version: string; count: number; onDone: () => void }): ReactNode {
  const lines: readonly BootLine[] = [
    'STORAGE',
    { label: 'NOTES', status: `${count} FOUND` },
    'THEME',
    'COMMAND BAR',
    { label: 'BIT', status: 'AWAKE' },
  ];
  return (
    <Box flexDirection="column" width="100%" height="100%" bg="bg" color="text" paddingX={3} paddingY={1}>
      <BootSequence
        title={`TNA SYSTEM v${version}`}
        subtitle="TERMINAL NOTES · Y-TUI"
        memory={640}
        lines={lines}
        lineDelay={70}
        memoryDuration={300}
        hold={350}
        onDone={onDone}
      />
      <Box position="absolute" bottom={1} right={3}>
        <Text color="textGhost">ANY KEY TO SKIP</Text>
      </Box>
    </Box>
  );
}

/**
 * TNA's full-screen app. Driven entirely by props: no file or database access here, so it
 * renders headlessly with `renderTest` and `createMemoryStore`.
 */
export function App({
  store,
  settings,
  onSettingsChange,
  version = '0.0.0',
  now = systemNow,
  resolveTheme = resolveThemeName,
  skipBoot = false,
}: AppProps): ReactNode {
  const [theme, setThemeState] = useState<ThemeName>(settings.theme);
  const [booted, setBooted] = useState(skipBoot);
  const [count] = useState(() => store.list().length);

  /** Applies a theme and persists it. Returns an error line if saving failed (the theme still applies). */
  const setTheme = (name: ThemeName): string | null => {
    setThemeState(name);
    try {
      onSettingsChange({ ...settings, theme: name });
      return null;
    } catch {
      return `ERR: THEME ${name.toUpperCase()} NOT SAVED.`;
    }
  };

  return (
    <ThemeProvider theme={THEMES[theme]}>
      {booted ? (
        <Shell store={store} theme={theme} setTheme={setTheme} version={version} now={now} resolveTheme={resolveTheme} />
      ) : (
        <Boot
          version={version}
          count={count}
          onDone={() => {
            setBooted(true);
          }}
        />
      )}
    </ThemeProvider>
  );
}
