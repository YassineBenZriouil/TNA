import type { ReactNode } from 'react';
import { Box, Spacer, Text, useHover } from '@ybz/y-tui';
import type { Note } from '../../types/note.js';
import { noteTitle, relativeTime } from '../format.js';

function NoteRow({
  note,
  idWidth,
  selected,
  now,
  onSelect,
}: {
  note: Note;
  idWidth: number;
  selected: boolean;
  now: Date;
  onSelect: (id: number) => void;
}): ReactNode {
  const [hovered, hoverProps] = useHover();
  // YBZ selection: a fill and a weight shift, no accent bar.
  const bg = selected ? 'active' : hovered ? 'hover' : undefined;
  return (
    <Box
      {...hoverProps}
      height={1}
      flexShrink={0}
      paddingX={1}
      columnGap={1}
      bg={bg}
      onClick={() => {
        onSelect(note.id);
      }}
    >
      <Text color={selected ? 'textSecondary' : 'textGhost'}>{String(note.id).padStart(idWidth, ' ')}</Text>
      <Box flexGrow={1} flexShrink={1} overflow="hidden">
        <Text color={selected ? 'text' : 'textMuted'} bold={selected} wrap="truncate">
          {noteTitle(note)}
        </Text>
      </Box>
      <Text color={selected ? 'textSecondary' : 'textGhost'}>{relativeTime(note.updatedAt, now)}</Text>
    </Box>
  );
}

/** Note list. Keys are handled by the app; rows select on click. */
export function Sidebar({
  notes,
  total,
  query,
  selectedId,
  width,
  height,
  now,
  onSelect,
}: {
  notes: readonly Note[];
  /** Notes in the store, regardless of the filter. */
  total: number;
  query: string;
  selectedId: number | undefined;
  width: number;
  /** Rows the sidebar occupies. */
  height: number;
  now: Date;
  onSelect: (id: number) => void;
}): ReactNode {
  const filtering = query !== '';
  const index = notes.findIndex((n) => n.id === selectedId);
  // Padding (2) and the heading (2), plus the query line (2) while filtering.
  const visible = Math.max(1, height - 4 - (filtering ? 2 : 0));
  // Keep the selection in view: follow it, centred, clamped to the ends.
  const offset = Math.max(0, Math.min(index - Math.floor(visible / 2), notes.length - visible));
  const shown = notes.slice(offset, offset + visible);
  const idWidth = Math.max(2, ...notes.map((n) => String(n.id).length));

  return (
    <Box
      width={width}
      flexShrink={0}
      flexDirection="column"
      bg="surface"
      borderStyle="single"
      borderColor="border"
      borderTop={false}
      borderBottom={false}
      borderLeft={false}
      paddingX={1}
      paddingY={1}
      overflow="hidden"
    >
      <Box height={1} flexShrink={0} paddingX={1} marginBottom={1}>
        <Text color="textGhost" bold wrap="truncate">
          {filtering ? `MATCHES ${notes.length}/${total}` : 'NOTES'}
        </Text>
        <Spacer />
        {filtering ? null : <Text color="textGhost">{String(total)}</Text>}
      </Box>
      {filtering ? (
        <Box height={1} flexShrink={0} paddingX={1} marginBottom={1}>
          <Text color="textMuted" wrap="truncate">
            {`/${query}`}
          </Text>
        </Box>
      ) : null}
      {notes.length === 0 ? (
        <Box paddingX={1}>
          <Text color="textGhost" wrap="truncate">
            {filtering ? 'NO MATCH.' : 'EMPTY.'}
          </Text>
        </Box>
      ) : (
        shown.map((note) => (
          <NoteRow key={note.id} note={note} idWidth={idWidth} selected={note.id === selectedId} now={now} onSelect={onSelect} />
        ))
      )}
    </Box>
  );
}
