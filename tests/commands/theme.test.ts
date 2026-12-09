import { describe, expect, it } from 'vitest';
import { resolveThemeName } from '../../src/commands/parse.js';

describe('resolveThemeName', () => {
  it.each([
    ['dark', 'dark'],
    ['light', 'light'],
    ['amber', 'amber'],
    ['green', 'green'],
    // TNA 1.x names.
    ['red', 'dark'],
    ['yellow', 'amber'],
    ['purple', 'dark'],
    ['cloud', 'light'],
    ['monokai', 'dark'],
    // Case and surrounding whitespace do not matter.
    ['  Yellow ', 'amber'],
    ['CLOUD', 'light'],
  ])('%j -> %s', (input, expected) => {
    expect(resolveThemeName(input)).toBe(expected);
  });

  it.each(['', '   ', 'blue', 'dark mode', 'constructor', '__proto__', 'toString', 'hasOwnProperty'])(
    'returns undefined for %j',
    (input) => {
      expect(resolveThemeName(input)).toBeUndefined();
    },
  );
});
