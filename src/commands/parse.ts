import { resolveThemeName } from '../storage/settings.js';

export { resolveThemeName };

export type Command =
  | { kind: 'new'; title: string; content: string }
  | { kind: 'list' }
  | { kind: 'delete'; id: number }
  | { kind: 'search'; query: string }
  | { kind: 'theme-list' }
  | { kind: 'theme-set'; name: string }
  | { kind: 'help' }
  | { kind: 'quit' }
  | { kind: 'empty' }
  | { kind: 'error'; message: string };

export const USAGE = {
  new: 'Usage: :new "Title" "Body"',
  delete: 'Usage: :delete <id>',
  search: 'Usage: :search <text>',
  theme: 'Usage: :theme <name> | :theme list',
  ytui: 'Usage: :ytui theme list | :ytui set theme <name>',
} as const;

const UNKNOWN = 'Unknown command. Type :help for usage.';

const error = (message: string): Command => ({ kind: 'error', message });
const usageError = (problem: string, usage: string): Command => error(`${problem} ${usage}`);

/** Opening quote -> closing quote. Straight quotes, plus the typographic pairs macOS auto-inserts. */
const QUOTES: ReadonlyMap<string, string> = new Map([
  ['"', '"'],
  ["'", "'"],
  ['\u201C', '\u201D'],
  ['\u2018', '\u2019'],
]);

/** `\"`, `\'` and `\\` are escapes; any other backslash is literal (so `C:\notes` survives). */
function unescape(raw: string, close: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charAt(i);
    const next = raw.charAt(i + 1);
    if (char === '\\' && (next === close || next === '"' || next === "'" || next === '\\')) {
      out += next;
      i++;
    } else {
      out += char;
    }
  }
  return out;
}

/** Index of the first unescaped `close` at or after `from`, or -1. */
function findClosing(text: string, from: number, close: string): number {
  for (let i = from; i < text.length; i++) {
    const char = text.charAt(i);
    if (char === '\\') {
      i++;
      continue;
    }
    if (char === close) return i;
  }
  return -1;
}

function isEscaped(text: string, index: number): boolean {
  let slashes = 0;
  for (let i = index - 1; i >= 0 && text.charAt(i) === '\\'; i--) slashes++;
  return slashes % 2 === 1;
}

/**
 * Parses `"Title" "Body"`. The title ends at its first unescaped closing quote; the body runs to the
 * final closing quote, so it may contain unescaped quotes (`"he said "hi""`) as well as escaped ones.
 */
function parseNew(rest: string): Command {
  if (rest === '') return usageError('Give the note a title and a body.', USAGE.new);

  const titleOpen = rest.charAt(0);
  const titleClose = QUOTES.get(titleOpen);
  if (titleClose === undefined) return usageError('Put the title in quotes.', USAGE.new);
  const titleEnd = findClosing(rest, 1, titleClose);
  if (titleEnd === -1) return usageError('The title is missing its closing quote.', USAGE.new);
  const title = unescape(rest.slice(1, titleEnd), titleClose);

  const body = rest.slice(titleEnd + 1).trim();
  if (body === '') return usageError('The note needs a body after the title.', USAGE.new);
  const bodyOpen = body.charAt(0);
  const bodyClose = QUOTES.get(bodyOpen);
  if (bodyClose === undefined) return usageError('Put the body in quotes.', USAGE.new);
  const last = body.length - 1;
  if (last === 0 || body.charAt(last) !== bodyClose || isEscaped(body, last)) {
    return usageError('The body is missing its closing quote.', USAGE.new);
  }
  const content = unescape(body.slice(1, last), bodyClose);
  if (content.trim() === '') return usageError('The note body cannot be empty.', USAGE.new);

  return { kind: 'new', title, content };
}

function parseId(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const match = /^\[?(\d+)\]?$/.exec(raw);
  if (!match) return undefined;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

const BAD_ID = 'The note id must be a positive whole number.';

/**
 * Parses one line of REPL input. Accepts the v1 grammar plus :search and :theme aliases.
 * Errors come back as `{ kind: 'error' }` with a message that says what is wrong and includes the usage.
 * Theme names are passed through as typed; use resolveThemeName() to map them (TNA 1.x names included).
 */
export function parseCommand(input: string): Command {
  const line = input.trim();
  if (line === '') return { kind: 'empty' };

  const tokens = line.split(/\s+/);
  const head = tokens[0] ?? '';
  const rest = line.slice(head.length).trim();

  // `:delete[3]` / `:delete3` written without a space.
  const glued = /^:delete(\[?\d+\]?)$/.exec(head);
  if (glued) {
    const id = parseId(glued[1]);
    return id === undefined ? usageError(BAD_ID, USAGE.delete) : { kind: 'delete', id };
  }

  switch (head) {
    case ':new':
      return parseNew(rest);
    case ':list':
    case ':ls':
      return { kind: 'list' };
    case ':delete':
    case ':rm': {
      if (tokens.length === 1) return usageError('Which note? Give its id.', USAGE.delete);
      if (tokens.length > 2) return usageError('Delete one note at a time.', USAGE.delete);
      const id = parseId(tokens[1]);
      return id === undefined ? usageError(BAD_ID, USAGE.delete) : { kind: 'delete', id };
    }
    case ':search':
    case ':find':
      return rest === '' ? usageError('What should I search for?', USAGE.search) : { kind: 'search', query: rest };
    case ':theme': {
      if (rest === '' || rest === 'list') return { kind: 'theme-list' };
      return tokens.length === 2
        ? { kind: 'theme-set', name: rest }
        : usageError('Theme names are a single word.', USAGE.theme);
    }
    case ':ytui': {
      if (tokens[1] === 'theme' && tokens[2] === 'list' && tokens.length === 3) return { kind: 'theme-list' };
      if (tokens[1] === 'set' && tokens[2] === 'theme' && tokens[3] !== undefined && tokens.length === 4) {
        return { kind: 'theme-set', name: tokens[3] };
      }
      return error(USAGE.ytui);
    }
    case ':help':
    case 'help':
      return { kind: 'help' };
    case 'tna':
      return tokens[1] === 'help' && tokens.length === 2 ? { kind: 'help' } : error(UNKNOWN);
    case ':q':
    case ':quit':
    case 'exit':
    case 'quit':
      return { kind: 'quit' };
    default:
      return error(head.startsWith(':') ? `Unknown command ${head}. Type :help for usage.` : UNKNOWN);
  }
}
