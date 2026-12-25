import { Heading } from '@astryxdesign/core/Heading';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import * as stylex from '@stylexjs/stylex';
import type { ReactNode, Ref } from 'react';

const styles = stylex.create({
  // Less room than this, and the actions go to a line of their own.
  text: { flexBasis: '60%' },
});

export interface PageHeaderProps {
  /** The only level 1 heading of the page. */
  title: string;
  /** One sentence about the page. */
  description?: string | undefined;
  /** Buttons for the page as a whole, the main one last. */
  actions?: ReactNode;
  /** The title. With it the title can take the focus, for example after a change of the page. */
  ref?: Ref<HTMLHeadingElement> | undefined;
}

/**
 * Title and actions of a page. Goes into `LayoutHeader`, or on top of `LayoutContent`.
 *
 * Responsive contract: the title and the description stay together and have at least 60 % of the width.
 * When the actions do not fit beside them, they go below.
 */
export function PageHeader({ title, description, actions, ref }: PageHeaderProps) {
  return (
    <HStack wrap="wrap" gap={3} vAlign="start">
      <StackItem size="fill" xstyle={styles.text}>
        <VStack gap={1}>
          <Heading level={1} {...(ref ? { ref, tabIndex: -1 } : {})}>
            {title}
          </Heading>
          {description ? <Text color="secondary">{description}</Text> : null}
        </VStack>
      </StackItem>
      {actions ? (
        <HStack wrap="wrap" gap={2}>
          {actions}
        </HStack>
      ) : null}
    </HStack>
  );
}
