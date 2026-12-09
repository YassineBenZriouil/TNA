import { useState, type ReactNode } from 'react';
import { Box, Mascot, useReducedMotion, useTimeout, type MascotMood } from '@ybz/y-tui';

/** A short Bit reaction: happy on save, sad on errors, surprised on delete. */
export interface BitEvent {
  id: number;
  mood: MascotMood;
  line: string;
}

/** Calls `onExpire` once, `ms` after mounting, on the app clock. Key it to restart. */
function Expire({ ms, onExpire }: { ms: number; onExpire: () => void }): ReactNode {
  useTimeout(onExpire, ms);
  return null;
}

const BUBBLE = 24;

/** Bit in the header. Idle with `idleLine`, or reacting to the latest event for a couple of seconds. */
export function TnaBit({
  event,
  idleLine,
  showBubble = true,
}: {
  event: BitEvent | null;
  idleLine: string;
  showBubble?: boolean | undefined;
}): ReactNode {
  const reduced = useReducedMotion();
  const [expired, setExpired] = useState<number | null>(null);
  const reacting = event !== null && event.id !== expired;
  const mood: MascotMood = reacting ? event.mood : 'idle';
  const line = reacting ? event.line : idleLine;

  return (
    // Fixed width (art 12, gap 1, bubble frame 5, cursor 1) so typing never shifts the header.
    <Box flexShrink={0} width={showBubble ? 12 + 1 + BUBBLE + 1 + 5 : undefined} overflow="hidden">
      {reacting ? (
        <Expire
          key={event.id}
          ms={event.mood === 'sad' ? 2600 : 1800}
          onExpire={() => {
            setExpired(event.id);
          }}
        />
      ) : null}
      <Mascot mood={mood} size="sm" animated={!reduced} {...(showBubble ? { say: line, bubbleWidth: BUBBLE } : {})} />
    </Box>
  );
}
