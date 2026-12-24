import type { ReactNode } from 'react';
import { Box, Kbd, Spacer, Text, stringWidth } from '@ybz/y-tui';

/** The short address, so every key hint still fits at 120 columns. It redirects to yassine.benzriouil.com. */
export const SITE = 'benzriouil.com';

/** Key hints in the system voice, most important first; the rest drop off on narrow screens. */
export const HINTS: readonly (readonly [string, string])[] = [
  ['n', 'NEW'],
  ['e', 'EDIT'],
  ['d', 'DELETE'],
  ['/', 'SEARCH'],
  [':', 'CMD'],
  ['↑↓', 'MOVE'],
  ['t', 'THEME'],
  ['?', 'HELP'],
  ['q', 'QUIT'],
];

export function Footer({ columns }: { columns: number }): ReactNode {
  const credit = SITE;
  let room = columns - 4 - stringWidth(credit) - 2;
  const shown: (readonly [string, string])[] = [];
  for (const hint of HINTS) {
    const w = stringWidth(hint[0]) + 2 + 1 + stringWidth(hint[1]) + 2;
    if (w > room) break;
    room -= w;
    shown.push(hint);
  }
  return (
    <Box height={1} flexShrink={0} paddingX={2} bg="surface" columnGap={2} overflow="hidden">
      {shown.map(([key, label]) => (
        <Box key={key} columnGap={1} flexShrink={0}>
          <Kbd>{key}</Kbd>
          <Text color="textMuted">{label}</Text>
        </Box>
      ))}
      <Spacer />
      <Text color="textGhost">{credit}</Text>
    </Box>
  );
}
