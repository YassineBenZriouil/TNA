import type { ReactNode } from 'react';
import { Box, Spacer, Text, TextInput, type KeyEvent } from '@ybz/y-tui';

export type Tone = 'info' | 'ok' | 'error';

export interface Status {
  text: string;
  tone: Tone;
}

/**
 * The line above the footer: the latest system reply, or the `:` command bar, or the `/`
 * search field. Esc leaves either field (TextInput lets Esc bubble to this wrapper).
 */
export function StatusBar({
  mode,
  status,
  right,
  command,
  onCommandChange,
  onCommandSubmit,
  query,
  onQueryChange,
  onQuerySubmit,
  onCancel,
}: {
  mode: 'browse' | 'command' | 'search';
  status: Status;
  /** Right-aligned context, e.g. `DARK · 5 NOTES`. */
  right: string;
  command: string;
  onCommandChange: (value: string) => void;
  onCommandSubmit: (value: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  onQuerySubmit: () => void;
  onCancel: () => void;
}): ReactNode {
  const onKeyDown = (e: KeyEvent): void => {
    if (e.key !== 'escape') return;
    e.stopPropagation();
    e.preventDefault();
    onCancel();
  };

  if (mode !== 'browse') {
    const isCommand = mode === 'command';
    return (
      <Box height={1} flexShrink={0} paddingX={2} columnGap={1} bg="recessed" onKeyDown={onKeyDown}>
        <Box flexShrink={0}>
          <Text bold>{isCommand ? ':' : '/'}</Text>
        </Box>
        <Box flexGrow={1} flexShrink={1} minWidth={0} overflow="hidden">
          <TextInput
            variant="plain"
            autoFocus
            bg="recessed"
            width="100%"
            value={isCommand ? command : query}
            onChange={isCommand ? onCommandChange : onQueryChange}
            onSubmit={isCommand ? onCommandSubmit : onQuerySubmit}
            placeholder={isCommand ? 'new "TITLE" "BODY" · delete 3 · theme light · help' : 'SEARCH TITLES AND BODIES'}
          />
        </Box>
        <Box flexShrink={0}>
          <Text color="textGhost">{isCommand ? 'ENTER RUNS · ESC CANCELS' : 'ENTER KEEPS · ESC CLEARS'}</Text>
        </Box>
      </Box>
    );
  }

  return (
    <Box height={1} flexShrink={0} paddingX={2} columnGap={2}>
      <Box flexShrink={1} overflow="hidden">
        <Text bold={status.tone !== 'info'} color={status.tone === 'info' ? 'textSecondary' : 'text'} wrap="truncate">
          {status.text}
        </Text>
      </Box>
      <Spacer />
      <Text color="textGhost" wrap="truncate">
        {right}
      </Text>
    </Box>
  );
}
