import { Heading } from '@astryxdesign/core/Heading';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { borderVars, colorVars, spacingVars } from '@astryxdesign/core/theme/tokens.stylex';
import { Money } from '@gaffyard/ui/Money';
import * as stylex from '@stylexjs/stylex';

const styles = stylex.create({
  rate: {
    borderInlineStartColor: colorVars['--color-accent'],
    borderInlineStartStyle: 'solid',
    borderInlineStartWidth: borderVars['--border-width'],
    paddingInlineStart: spacingVars['--spacing-4'],
  },
});

export default function HomePage() {
  return (
    <Layout
      content={
        <LayoutContent role="main">
          <VStack gap={4} hAlign="start">
            <Heading level={1}>Gaffyard</Heading>
            <Text type="large">The platform for cinema and AV equipment rental houses.</Text>
            <VStack gap={1} xstyle={styles.rate}>
              <Text type="supporting">Example day rate</Text>
              <Money value={{ amount: 48_500, currency: 'USD' }} locale="en" type="large" />
            </VStack>
            <Link href="https://github.com/KhaledSaeed18/gaffyard" isExternalLink>
              Source code
            </Link>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
