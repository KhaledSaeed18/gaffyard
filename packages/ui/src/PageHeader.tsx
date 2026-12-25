import { Heading } from '@astryxdesign/core/Heading';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { ReactNode } from 'react';

export interface PageHeaderProps {
  /** The only level 1 heading of the page. */
  title: string;
  /** One sentence about the page. */
  description?: string;
  /** Buttons for the page as a whole, the main one last. */
  actions?: ReactNode;
}

/**
 * Title and actions of a page. Goes into `LayoutHeader`, or on top of `LayoutContent`.
 *
 * Responsive contract: the title takes the room that the actions leave. When both do not fit in one
 * line, the actions go below the title.
 */
export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <VStack gap={1}>
      <HStack wrap="wrap" gap={3} vAlign="center">
        <StackItem size="fill">
          <Heading level={1}>{title}</Heading>
        </StackItem>
        {actions ? (
          <HStack wrap="wrap" gap={2}>
            {actions}
          </HStack>
        ) : null}
      </HStack>
      {description ? <Text color="secondary">{description}</Text> : null}
    </VStack>
  );
}
