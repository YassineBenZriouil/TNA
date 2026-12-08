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

// `"Title" "Body"`: each part in single or double quotes (they may differ). The body
// runs to the final matching quote, so it may itself contain quotes.
const NEW_ARGS = /^(['"])(.*?)\1\s+(['"])(.*)\3$/s;

const error = (message: string): Command => ({ kind: 'error', message });

function parseId(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const match = /^\[?(\d+)\]?$/.exec(raw);
  if (!match) return undefined;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

/** Parses one line of REPL input. Accepts the v1 grammar plus :search and :theme aliases. */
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
    return id === undefined ? error(USAGE.delete) : { kind: 'delete', id };
  }

  switch (head) {
    case ':new': {
      const match = NEW_ARGS.exec(rest);
      if (!match) return error(USAGE.new);
      return { kind: 'new', title: match[2] ?? '', content: match[4] ?? '' };
    }
    case ':list':
    case ':ls':
      return { kind: 'list' };
    case ':delete':
    case ':rm': {
      if (tokens.length !== 2) return error(USAGE.delete);
      const id = parseId(tokens[1]);
      return id === undefined ? error(USAGE.delete) : { kind: 'delete', id };
    }
    case ':search':
    case ':find':
      return rest === '' ? error(USAGE.search) : { kind: 'search', query: rest };
    case ':theme': {
      if (rest === '' || rest === 'list') return { kind: 'theme-list' };
      return tokens.length === 2 ? { kind: 'theme-set', name: rest } : error(USAGE.theme);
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
      return error(UNKNOWN);
  }
}
