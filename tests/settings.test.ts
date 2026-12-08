import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadSettings, saveSettings } from '../src/storage/index.js';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tna-settings-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('settings', () => {
  it('defaults to the dark theme when no file exists', () => {
    expect(loadSettings(dir)).toEqual({ theme: 'dark' });
  });

  it('round-trips through settings.json, creating the directory', () => {
    const nested = join(dir, 'a', 'b');
    saveSettings({ theme: 'amber' }, nested);
    expect(JSON.parse(readFileSync(join(nested, 'settings.json'), 'utf8'))).toEqual({ theme: 'amber' });
    expect(loadSettings(nested)).toEqual({ theme: 'amber' });
  });

  it('falls back to defaults on malformed or unknown values', () => {
    writeFileSync(join(dir, 'settings.json'), '{not json');
    expect(loadSettings(dir)).toEqual({ theme: 'dark' });
    writeFileSync(join(dir, 'settings.json'), '{"theme":"monokai"}');
    expect(loadSettings(dir)).toEqual({ theme: 'dark' });
  });
});
