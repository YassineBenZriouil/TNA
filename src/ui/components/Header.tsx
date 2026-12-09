import type { ReactNode } from 'react';
import { BigText, Box, Spacer, Text } from '@ybz/y-tui';

/** The title block. `compact` is a single bar for short terminals. */
export function Header({
  compact,
  subtitle,
  bit,
  status,
}: {
  compact: boolean;
  /** Muted line under the tagline, e.g. `5 NOTES · DARK`. */
  subtitle: string;
  bit: ReactNode;
  /** Compact header only: what Bit would say. */
  status: string;
}): ReactNode {
  if (compact) {
    return (
      <Box height={1} flexShrink={0} paddingX={2} bg="surface" columnGap={1}>
        <Text bold>TNA</Text>
        <Text color="textMuted">· TERMINAL NOTES</Text>
        <Spacer />
        <Text color="textSecondary" wrap="truncate">
          {status}
        </Text>
      </Box>
    );
  }
  return (
    <Box
      flexShrink={0}
      paddingX={3}
      paddingTop={1}
      columnGap={3}
      alignItems="center"
      borderStyle="single"
      borderColor="border"
      borderTop={false}
      borderLeft={false}
      borderRight={false}
    >
      <BigText size="xl" flexShrink={0}>
        TNA
      </BigText>
      <Box flexDirection="column" flexShrink={1} overflow="hidden">
        <Text bold>TERMINAL NOTES.</Text>
        <Text color="textMuted" wrap="truncate">
          {subtitle}
        </Text>
      </Box>
      <Spacer />
      {bit}
    </Box>
  );
}
