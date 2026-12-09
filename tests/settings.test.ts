import { chmodSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadSettings, saveSettings } from '../src/storage/index.js';
import { useTempTnaHome } from './fixtures/legacy-schemas.js';

const tempDir = useTempTnaHome('tna-settings-');
const settingsFile = (): string => join(tempDir(), 'settings.json');

describe('settings', () => {
  it('defaults to the dark theme when no file exists', () => {
    expect(loadSettings(tempDir())).toEqual({ theme: 'dark' });
    expect(loadSettings(join(tempDir(), 'does', 'not', 'exist'))).toEqual({ theme: 'dark' });
  });

  it('round-trips through settings.json, creating the directory', () => {
    const nested = join(tempDir(), 'a', 'b');
    saveSettings({ theme: 'amber' }, nested);
    expect(JSON.parse(readFileSync(join(nested, 'settings.json'), 'utf8'))).toEqual({ theme: 'amber' });
    expect(loadSettings(nested)).toEqual({ theme: 'amber' });
  });

  it.each([
    ['malformed JSON', '{not json'],
    ['empty file', ''],
    ['null', 'null'],
    ['array', '["green"]'],
    ['string', '"green"'],
    ['missing theme', '{}'],
    ['non-string theme', '{"theme": 42}'],
    ['unknown theme', '{"theme":"neon"}'],
    ['prototype key', '{"theme":"constructor"}'],
  ])('falls back to defaults on %s', (_label, contents) => {
    writeFileSync(settingsFile(), contents);
    expect(loadSettings(tempDir())).toEqual({ theme: 'dark' });
  });

  it('keeps valid fields from a partial file and ignores unknown keys', () => {
    writeFileSync(settingsFile(), '{"theme":"green","fontSize":14}');
    expect(loadSettings(tempDir())).toEqual({ theme: 'green' });
  });

  it('maps TNA 1.x theme names', () => {
    writeFileSync(settingsFile(), '{"theme":"yellow"}');
    expect(loadSettings(tempDir())).toEqual({ theme: 'amber' });
    writeFileSync(settingsFile(), '{"theme":"Cloud"}');
    expect(loadSettings(tempDir())).toEqual({ theme: 'light' });
    writeFileSync(settingsFile(), '{"theme":"monokai"}');
    expect(loadSettings(tempDir())).toEqual({ theme: 'dark' });
  });

  it('does not throw when settings.json is a directory', () => {
    mkdirSync(settingsFile());
    expect(loadSettings(tempDir())).toEqual({ theme: 'dark' });
  });

  it('writes atomically, replacing the old file and leaving no temp files behind', () => {
    saveSettings({ theme: 'green' }, tempDir());
    saveSettings({ theme: 'light' }, tempDir());
    expect(readdirSync(tempDir()).filter((name) => name.startsWith('settings'))).toEqual(['settings.json']);
    expect(loadSettings(tempDir())).toEqual({ theme: 'light' });
  });

  it('never writes an invalid theme', () => {
    saveSettings({ theme: 'neon' as 'dark' }, tempDir());
    expect(JSON.parse(readFileSync(settingsFile(), 'utf8'))).toEqual({ theme: 'dark' });
  });

  it('surfaces write errors and cleans up the temp file', () => {
    mkdirSync(settingsFile()); // rename onto a non-empty directory fails
    writeFileSync(join(settingsFile(), 'blocker'), '');
    expect(() => {
      saveSettings({ theme: 'green' }, tempDir());
    }).toThrow();
    expect(readdirSync(tempDir()).filter((name) => name.endsWith('.tmp'))).toEqual([]);
  });

  it.skipIf(process.platform === 'win32')('keeps settings private: file 0600, directory 0700', () => {
    const dir = join(tempDir(), 'private');
    mkdirSync(dir, { mode: 0o755 });
    chmodSync(dir, 0o755);
    saveSettings({ theme: 'green' }, dir);
    expect(statSync(dir).mode & 0o777).toBe(0o700);
    expect(statSync(join(dir, 'settings.json')).mode & 0o777).toBe(0o600);
  });
});
