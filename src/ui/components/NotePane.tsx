import type { ReactNode } from 'react';
import { Box, Card, EmptyState, Kbd, ScrollView, Text } from '@ybz/y-tui';
import type { Note } from '../../types/note.js';
import { noteTitle, stamp } from '../format.js';

/** The selected note in a card, or an empty state. */
export function NotePane({ note, empty, query, now }: { note: Note | undefined; empty: boolean; query: string; now: Date }): ReactNode {
  if (note === undefined) {
    return (
      <Box flexDirection="column" flexGrow={1} paddingX={3} paddingY={1}>
        {empty ? (
          <EmptyState
            title="NO NOTES YET. PRESS N."
            description={'OR TYPE :new "TITLE" "BODY" IN THE COMMAND BAR.'}
            actions={
              <Box columnGap={1}>
                <Kbd>n</Kbd>
                <Text color="textMuted">NEW NOTE</Text>
                <Text color="textGhost"> </Text>
                <Kbd>:</Kbd>
                <Text color="textMuted">COMMAND</Text>
              </Box>
            }
          />
        ) : (
          <EmptyState title={`NO MATCH FOR "${query}".`} description="ESC CLEARS THE SEARCH." />
        )}
      </Box>
    );
  }
  const edited = note.updatedAt !== note.createdAt;
  const meta = `CREATED ${stamp(note.createdAt, now)}${edited ? ` · EDITED ${stamp(note.updatedAt, now)}` : ''}`;
  return (
    <Box flexDirection="column" flexGrow={1} flexShrink={1} minHeight={0} paddingX={3} paddingY={1}>
      <Card
        variant="outlined"
        eyebrow={`NOTE ${note.id}`}
        title={noteTitle(note)}
        subtitle={meta}
        divider
        flexGrow={1}
        flexShrink={1}
        minHeight={0}
      >
        <ScrollView key={note.id} flexGrow={1} flexShrink={1} focusable={false} wheelStep={3}>
          <Box flexDirection="column" flexShrink={0} paddingRight={1}>
            {note.content.trim() === '' ? (
              <Text color="textGhost">EMPTY BODY.</Text>
            ) : (
              <Text color="textSecondary">{note.content}</Text>
            )}
          </Box>
        </ScrollView>
      </Card>
    </Box>
  );
}
