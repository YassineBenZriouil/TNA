import { describe, expect, it, vi } from 'vitest';
import { renderTest } from '@ybz/y-tui/testing';
import { createMemoryStore } from '../../src/storage/index.js';
import type { NoteInput, NoteStore } from '../../src/types/note.js';
import type { Settings } from '../../src/types/settings.js';
import { App } from '../../src/ui/App.js';
import { HINTS } from '../../src/ui/components/Footer.js';

const SEED: NoteInput[] = [
  { title: 'Groceries', content: 'eggs, oat milk, coffee' },
  { title: 'Standup', content: 'ship the search filter' },
  { title: 'Ideas', content: 'a notes app that boots like a terminal' },
];

const NOW = new Date('2026-12-09T12:00:00Z');

function setup(
  options: { seed?: NoteInput[]; skipBoot?: boolean; reducedMotion?: boolean; settings?: Settings } = {},
): { t: ReturnType<typeof renderTest>; store: NoteStore; onSettingsChange: ReturnType<typeof vi.fn> } {
  const store = createMemoryStore(options.seed ?? SEED);
  const onSettingsChange = vi.fn();
  const t = renderTest(
    <App
      store={store}
      settings={options.settings ?? { theme: 'dark' }}
      onSettingsChange={onSettingsChange}
      version="2.0.0"
      now={() => NOW}
      skipBoot={options.skipBoot ?? true}
    />,
    { columns: 120, rows: 36, reducedMotion: options.reducedMotion ?? false },
  );
  return { t, store, onSettingsChange };
}

describe('App', () => {
  it('boots, and any key skips the boot log', () => {
    const { t } = setup({ skipBoot: false });
    expect(t.lastFrame()).toContain('TNA SYSTEM v2.0.0');
    expect(t.lastFrame()).toContain('ANY KEY TO SKIP');
    t.press('x');
    expect(t.lastFrame()).not.toContain('ANY KEY TO SKIP');
    expect(t.lastFrame()).toContain('TERMINAL NOTES.');
  });

  it('skips the boot log under reduced motion', () => {
    const { t } = setup({ skipBoot: false, reducedMotion: true });
    expect(t.lastFrame()).toContain('TERMINAL NOTES.');
  });

  it('finishes booting on its own', () => {
    const { t } = setup({ skipBoot: false });
    t.advance(3000);
    expect(t.lastFrame()).toContain('TERMINAL NOTES.');
  });

  it('lists seeded notes and shows the first one', () => {
    const { t } = setup();
    const frame = t.lastFrame();
    for (const note of SEED) expect(frame).toContain(note.title);
    expect(frame).toContain('NOTE 1');
    expect(frame).toContain('eggs, oat milk, coffee');
  });

  it('moves the selection with j/k and arrows, and on click', () => {
    const { t } = setup();
    t.press('j');
    expect(t.lastFrame()).toContain('ship the search filter');
    t.press('down');
    expect(t.lastFrame()).toContain('a notes app that boots');
    t.press('k');
    expect(t.lastFrame()).toContain('ship the search filter');
    const at = t.find('Groceries');
    expect(at).toBeDefined();
    t.click(at?.x ?? 0, at?.y ?? 0);
    expect(t.lastFrame()).toContain('eggs, oat milk, coffee');
  });

  it('creates a note through the dialog', () => {
    const { t, store } = setup();
    t.press('n');
    t.advance(300);
    expect(t.lastFrame()).toContain('NEW NOTE');
    t.type('Dentist');
    t.press('enter');
    t.type('Tuesday 9am');
    t.press('ctrl+s');
    t.advance(300);
    const created = store.list().at(-1);
    expect(created?.title).toBe('Dentist');
    expect(created?.content).toBe('Tuesday 9am');
    expect(t.lastFrame()).toContain('NOTE 4 SAVED.');
    expect(t.lastFrame()).toContain('Tuesday 9am');
  });

  it('edits the selected note', () => {
    const { t, store } = setup();
    t.press('e');
    t.advance(300);
    expect(t.lastFrame()).toContain('EDIT NOTE 1');
    t.type(' list');
    t.press('ctrl+s');
    expect(store.get(1)?.title).toBe('Groceries list');
  });

  it('deletes only after confirming', () => {
    const { t, store } = setup();
    t.press('d');
    t.advance(300);
    expect(t.lastFrame()).toContain('DELETE NOTE 1?');
    t.press('n');
    expect(store.list()).toHaveLength(3);
    t.press('d');
    t.advance(300);
    t.press('y');
    expect(store.get(1)).toBeUndefined();
    expect(t.lastFrame()).toContain('NOTE 1 DELETED.');
    expect(t.lastFrame()).toContain('ship the search filter');
  });

  it('runs :new and :delete from the command bar', () => {
    const { t, store } = setup();
    t.press(':');
    t.type('new "x" "y"');
    t.press('enter');
    expect(store.list().at(-1)).toMatchObject({ title: 'x', content: 'y' });
    expect(t.lastFrame()).toContain('NOTE 4 SAVED.');

    t.press(':');
    t.type(':delete 1');
    t.press('enter');
    expect(store.get(1)).toBeUndefined();
    expect(t.lastFrame()).toContain('NOTE 1 DELETED.');

    t.press(':');
    t.type('delete 9');
    t.press('enter');
    expect(t.lastFrame()).toContain('ERR: NO NOTE WITH ID 9');
  });

  it('reports parse errors and unknown themes in the status line', () => {
    const { t, onSettingsChange } = setup();
    t.press(':');
    t.type('bogus');
    t.press('enter');
    expect(t.lastFrame()).toContain('ERR: Unknown command');
    t.press(':');
    t.type('ytui set theme neon');
    t.press('enter');
    expect(t.lastFrame()).toContain('ERR: UNKNOWN THEME "neon"');
    expect(onSettingsChange).not.toHaveBeenCalled();
    t.press(':');
    t.type('theme light');
    t.press('enter');
    expect(onSettingsChange).toHaveBeenLastCalledWith({ theme: 'light' });
    // TNA 1.x names map through storage's alias table.
    t.press(':');
    t.type('theme MONOKAI');
    t.press('enter');
    expect(onSettingsChange).toHaveBeenLastCalledWith({ theme: 'dark' });
  });

  it('escape cancels the command bar without running anything', () => {
    const { t, store } = setup();
    t.press(':');
    t.type('delete 1');
    t.press('escape');
    expect(store.list()).toHaveLength(3);
    expect(t.lastFrame()).toContain('READY.');
  });

  it('filters the list live with /', () => {
    const { t } = setup();
    t.press('/');
    t.type('ship');
    let frame = t.lastFrame();
    expect(frame).toContain('MATCHES 1/3');
    expect(frame).toContain('Standup');
    expect(frame).not.toContain('Groceries');
    t.press('enter');
    expect(t.lastFrame()).toContain('1 MATCH. ESC CLEARS.');
    t.press('escape');
    frame = t.lastFrame();
    expect(frame).toContain('Groceries');
    expect(frame).toContain('Standup');
  });

  it('cycles the theme with t and reports it', () => {
    const { t, onSettingsChange } = setup();
    t.press('t');
    expect(onSettingsChange).toHaveBeenLastCalledWith({ theme: 'light' });
    t.press('t');
    expect(onSettingsChange).toHaveBeenLastCalledWith({ theme: 'amber' });
    t.press('t');
    expect(onSettingsChange).toHaveBeenLastCalledWith({ theme: 'green' });
    t.press('t');
    expect(onSettingsChange).toHaveBeenLastCalledWith({ theme: 'dark' });
    expect(t.lastFrame()).toContain('THEME: DARK.');
  });

  it('shows the empty state', () => {
    const { t } = setup({ seed: [] });
    expect(t.lastFrame()).toContain('NO NOTES YET. PRESS N.');
    expect(t.lastFrame()).toContain('EMPTY.');
  });

  it('opens help with ? and quits with q', () => {
    const { t } = setup();
    t.press('?');
    t.advance(300);
    expect(t.lastFrame()).toContain('COMMANDS');
    expect(t.lastFrame()).toContain(':ytui set theme');
    t.press('escape');
    expect(t.lastFrame()).not.toContain(':ytui set theme');
    t.press('q');
    expect(t.exited).toBe(true);
  });

  it('quits with :q', () => {
    const { t } = setup();
    t.press(':');
    t.type('q');
    t.press('enter');
    expect(t.exited).toBe(true);
  });

  it('fits every key hint and the credit in the footer at 120 columns', () => {
    const { t } = setup();
    const footer = t.lastFrame().trimEnd().split('\n').at(-1) ?? '';
    for (const [, label] of HINTS) expect(footer).toContain(label);
    expect(footer).toMatch(/ q {2}QUIT +benzriouil\.com$/);
  });

  it('has no GitHub links', () => {
    const { t } = setup();
    expect(t.lastFrame().toLowerCase()).not.toContain('github');
    t.press('?');
    t.advance(300);
    expect(t.lastFrame().toLowerCase()).not.toContain('github');
    expect(t.lastFrame()).toContain('BUILT ON Y-TUI · yassine.benzriouil.com');
  });
});
