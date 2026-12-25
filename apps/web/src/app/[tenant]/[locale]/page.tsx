import { Heading } from '@astryxdesign/core/Heading';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { borderVars, colorVars, spacingVars } from '@astryxdesign/core/theme/tokens.stylex';
import { Money } from '@gaffyard/ui/Money';
import * as stylex from '@stylexjs/stylex';
import type { Metadata } from 'next';
import { locales } from '@/shared/i18n/locales';
import { currentSite } from '@/shared/tenant/current-tenant';
import { ColorModeSwitch } from '@/shared/theme/color-mode-switch';

const styles = stylex.create({
  rate: {
    borderInlineStartColor: colorVars['--color-accent'],
    borderInlineStartStyle: 'solid',
    borderInlineStartWidth: borderVars['--border-width'],
    paddingInlineStart: spacingVars['--spacing-4'],
  },
});

/** A tenant can have several hosts, and search engines should list one of them. */
export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await currentSite();
  return { alternates: { canonical: `/${locale}` } };
}

export default async function HomePage() {
  const { tenant, locale } = await currentSite();
  return (
    <Layout
      content={
        <LayoutContent role="main">
          <VStack gap={4} hAlign="start">
            <Heading level={1}>{tenant.name}</Heading>
            <Text type="large">Cinema and AV equipment for rent.</Text>
            <VStack gap={1} xstyle={styles.rate}>
              <Text type="supporting">Example day rate</Text>
              <Money
                value={{ amount: 48_500, currency: tenant.currency }}
                locale={locales[locale].lang}
                type="large"
              />
            </VStack>
            <ColorModeSwitch />
            <Link href="https://github.com/KhaledSaeed18/gaffyard" isExternalLink>
              Source code
            </Link>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
