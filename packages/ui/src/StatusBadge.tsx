import { HStack } from '@astryxdesign/core/Stack';
import { StatusDot, type StatusDotProps } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';

export interface StatusBadgeProps {
  /** Meaning of the colour, as on StatusDot. */
  variant: StatusDotProps['variant'];
  /** The status in words, because colour alone does not say it. */
  label: string;
}

/** The status of one record. A dot with its text, not a solid badge, so that a column of them stays calm. */
export function StatusBadge({ variant, label }: StatusBadgeProps) {
  return (
    <HStack gap={2} vAlign="center">
      {/* The text says the same, so a screen reader would read it twice. */}
      <StatusDot variant={variant} label={label} aria-hidden />
      <Text>{label}</Text>
    </HStack>
  );
}
