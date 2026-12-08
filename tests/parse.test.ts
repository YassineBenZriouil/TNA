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
    [':delete 3', { kind: 'delete', id: 3 }],
    [':delete [3]', { kind: 'delete', id: 3 }],
    [':delete[3]', { kind: 'delete', id: 3 }],
    [':delete[12', { kind: 'delete', id: 12 }],
    [':search Hello World', { kind: 'search', query: 'Hello World' }],
    [':ytui theme list', { kind: 'theme-list' }],
    [':theme list', { kind: 'theme-list' }],
    [':theme', { kind: 'theme-list' }],
    [':ytui set theme amber', { kind: 'theme-set', name: 'amber' }],
    [':theme green', { kind: 'theme-set', name: 'green' }],
    [':help', { kind: 'help' }],
    ['help', { kind: 'help' }],
    ['tna help', { kind: 'help' }],
    [':q', { kind: 'quit' }],
    ['exit', { kind: 'quit' }],
    ['', { kind: 'empty' }],
    ['   ', { kind: 'empty' }],
  ])('%j', (input, expected) => {
    expect(parseCommand(input)).toEqual(expected);
  });

  it.each([
    [':new "only title"', USAGE.new],
    [':new no quotes', USAGE.new],
    [':delete', USAGE.delete],
    [':delete abc', USAGE.delete],
    [':delete 0', USAGE.delete],
    [':delete 3abc', USAGE.delete],
    [':search', USAGE.search],
    [':ytui', USAGE.ytui],
    [':ytui set theme', USAGE.ytui],
  ])('rejects %j', (input, message) => {
    expect(parseCommand(input)).toEqual({ kind: 'error', message });
  });

  it('reports unknown commands', () => {
    expect(parseCommand(':nope')).toMatchObject({ kind: 'error' });
    expect(parseCommand('tna list')).toMatchObject({ kind: 'error' });
  });
});
