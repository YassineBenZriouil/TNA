import { describe, expect, it } from 'vitest';
import { parseCommand, USAGE } from '../src/commands/parse.js';

describe('parseCommand', () => {
  it.each([
    [':new "Title" "Body"', { kind: 'new', title: 'Title', content: 'Body' }],
    [":new 'Title' 'Body text'", { kind: 'new', title: 'Title', content: 'Body text' }],
    [':new "Mixed" \'quotes\'', { kind: 'new', title: 'Mixed', content: 'quotes' }],
    [':new "" "untitled"', { kind: 'new', title: '', content: 'untitled' }],
    [':new "Quote" "he said "hi""', { kind: 'new', title: 'Quote', content: 'he said "hi"' }],
    ['  :list  ', { kind: 'list' }],
    [':ls', { kind: 'list' }],
    [':delete 3', { kind: 'delete', id: 3 }],
    [':rm 3', { kind: 'delete', id: 3 }],
    [':delete [3]', { kind: 'delete', id: 3 }],
    [':delete[3]', { kind: 'delete', id: 3 }],
    [':delete[12', { kind: 'delete', id: 12 }],
    [':search Hello World', { kind: 'search', query: 'Hello World' }],
    [':find x', { kind: 'search', query: 'x' }],
    [':ytui theme list', { kind: 'theme-list' }],
    [':theme list', { kind: 'theme-list' }],
    [':theme', { kind: 'theme-list' }],
    [':ytui set theme amber', { kind: 'theme-set', name: 'amber' }],
    [':theme green', { kind: 'theme-set', name: 'green' }],
    [':theme Monokai', { kind: 'theme-set', name: 'Monokai' }],
    [':help', { kind: 'help' }],
    ['help', { kind: 'help' }],
    ['tna help', { kind: 'help' }],
    [':q', { kind: 'quit' }],
    [':quit', { kind: 'quit' }],
    ['exit', { kind: 'quit' }],
    ['', { kind: 'empty' }],
    ['   ', { kind: 'empty' }],
  ])('%j', (input, expected) => {
    expect(parseCommand(input)).toEqual(expected);
  });

  // Every error says what is wrong and still includes the usage line.
  it.each([
    [':new', USAGE.new, 'title and a body'],
    [':new "only title"', USAGE.new, 'body'],
    [':new no quotes', USAGE.new, 'title in quotes'],
    [':delete', USAGE.delete, 'Which note'],
    [':delete abc', USAGE.delete, 'positive whole number'],
    [':delete 0', USAGE.delete, 'positive whole number'],
    [':delete -1', USAGE.delete, 'positive whole number'],
    [':delete 1.5', USAGE.delete, 'positive whole number'],
    [':delete 3abc', USAGE.delete, 'positive whole number'],
    [':delete 99999999999999999999', USAGE.delete, 'positive whole number'],
    [':delete 1 2', USAGE.delete, 'one note at a time'],
    [':delete0', USAGE.delete, 'positive whole number'],
    [':search', USAGE.search, 'search for'],
    [':search    ', USAGE.search, 'search for'],
    [':theme dark mode', USAGE.theme, 'single word'],
    [':ytui', USAGE.ytui, USAGE.ytui],
    [':ytui set theme', USAGE.ytui, USAGE.ytui],
  ])('rejects %j', (input, usage, problem) => {
    const result = parseCommand(input);
    expect(result.kind).toBe('error');
    if (result.kind !== 'error') return;
    expect(result.message).toContain(usage);
    expect(result.message).toContain(problem);
  });

  it('reports unknown commands, naming the command', () => {
    expect(parseCommand(':nope')).toEqual({ kind: 'error', message: 'Unknown command :nope. Type :help for usage.' });
    expect(parseCommand('tna list')).toMatchObject({ kind: 'error' });
    expect(parseCommand('hello there')).toMatchObject({ kind: 'error' });
  });
});
