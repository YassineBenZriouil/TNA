import { describe, expect, it } from 'vitest';
import { parseCommand, USAGE } from '../../src/commands/parse.js';

describe(':new quote handling', () => {
  it.each([
    // Escaped quotes in title and body.
    [String.raw`:new "say \"hi\"" "body"`, 'say "hi"', 'body'],
    [String.raw`:new "t" "he said \"hi\""`, 't', 'he said "hi"'],
    [String.raw`:new 'it\'s' 'don\'t'`, "it's", "don't"],
    [String.raw`:new "a \\ b" "c"`, 'a \\ b', 'c'],
    // Other backslashes stay literal (paths survive).
    [String.raw`:new "path" "C:\notes\todo.txt"`, 'path', String.raw`C:\notes\todo.txt`],
    // A quote of the other kind needs no escaping.
    [`:new "it's" 'say "hi"'`, "it's", 'say "hi"'],
    // Extra spaces anywhere between parts, and no space at all.
    [':new    "Title"      "Body"   ', 'Title', 'Body'],
    [':new "Title""Body"', 'Title', 'Body'],
    // Whitespace inside quotes is kept (the store trims titles itself).
    [':new "  padded  " "  body  "', '  padded  ', '  body  '],
    // Unicode, emoji and multi-line bodies.
    [':new "Café ☕" "naïve résumé 日本語 🎉"', 'Café ☕', 'naïve résumé 日本語 🎉'],
    [':new "multi" "line one\nline two"', 'multi', 'line one\nline two'],
    // Typographic quotes inserted by macOS smart punctuation.
    [':new \u201CSmart\u201D \u201Cquotes\u201D', 'Smart', 'quotes'],
    [':new \u2018single\u2019 \u2018smart\u2019', 'single', 'smart'],
  ])('%s', (input, title, content) => {
    expect(parseCommand(input)).toEqual({ kind: 'new', title, content });
  });

  it.each([
    [':new "unterminated', 'title is missing its closing quote'],
    [String.raw`:new "escaped end\"`, 'title is missing its closing quote'],
    [':new "t" "unterminated', 'body is missing its closing quote'],
    [String.raw`:new "t" "escaped end\"`, 'body is missing its closing quote'],
    [':new "t" "', 'body is missing its closing quote'],
    [':new "t" body', 'body in quotes'],
    [':new "t" ""', 'body cannot be empty'],
    [':new "t" "   "', 'body cannot be empty'],
    [':new "t" \'mismatch"', 'body is missing its closing quote'],
  ])('rejects %s', (input, problem) => {
    const result = parseCommand(input);
    expect(result.kind).toBe('error');
    if (result.kind !== 'error') return;
    expect(result.message).toContain(problem);
    expect(result.message).toContain(USAGE.new);
  });
});
