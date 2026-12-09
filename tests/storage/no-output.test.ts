import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveThemeName } from '../../src/commands/parse.js';
import { createMemoryStore, loadSettings, openNoteStore, saveSettings } from '../../src/storage/index.js';
import { useTempTnaHome, V1_SCHEMA, writeFixture } from '../fixtures/legacy-schemas.js';

const tempDir = useTempTnaHome('tna-quiet-');

afterEach(() => {
  vi.restoreAllMocks();
});

// The full-screen UI owns the terminal: storage must never print, even on errors or migrations.
describe('storage is silent', () => {
  it('writes nothing to stdout, stderr or the console', () => {
    const spies = [
      vi.spyOn(process.stdout, 'write'),
      vi.spyOn(process.stderr, 'write'),
      vi.spyOn(process, 'emitWarning'),
      ...(['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => vi.spyOn(console, method)),
    ];

    const path = writeFixture(join(tempDir(), 'legacy.db'), [V1_SCHEMA, `INSERT INTO notes (body) VALUES ('x')`]);
    for (const store of [openNoteStore({ path }), openNoteStore(), createMemoryStore()]) {
      const note = store.create({ title: 't', content: 'c' });
      store.update(note.id, { title: 'u', content: 'v' });
      store.search('v');
      store.list();
      expect(() => store.create({ title: 't', content: '' })).toThrow();
      store.remove(note.id);
      store.close();
      store.close();
      expect(() => store.list()).toThrow();
    }
    saveSettings({ theme: 'green' }, tempDir());
    loadSettings(tempDir());
    loadSettings(join(tempDir(), 'missing'));
    resolveThemeName('cloud');

    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});
