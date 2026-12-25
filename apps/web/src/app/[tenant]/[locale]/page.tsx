import { Heading } from '@astryxdesign/core/Heading';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { borderVars, colorVars, spacingVars } from '@astryxdesign/core/theme/tokens.stylex';
import { Money } from '@gaffyard/ui/Money';
import * as stylex from '@stylexjs/stylex';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitch } from '@/shared/i18n/language-switch';
import { locales } from '@/shared/i18n/locales';
import { routes } from '@/shared/lib/routes';
import { currentSite } from '@/shared/tenant/current-tenant';
import { pageAlternates } from '@/shared/tenant/page-alternates';
import { ColorModeSwitch } from '@/shared/theme/color-mode-switch';

const styles = stylex.create({
  rate: {
    borderInlineStartColor: colorVars['--color-accent'],
    borderInlineStartStyle: 'solid',
    borderInlineStartWidth: borderVars['--border-width'],
    paddingInlineStart: spacingVars['--spacing-4'],
  },
});

/** An example until there is a catalogue: 4 January in the Gulf, and still the day before in the US. */
const exampleRental = { days: 3, start: new Date('2027-01-03T21:30:00Z') };

export async function generateMetadata(): Promise<Metadata> {
  const { tenant, locale } = await currentSite();
  const t = await getTranslations('home');
  return {
    title: t('title', { tenant: tenant.name }),
    alternates: pageAlternates(tenant.locales, locale, routes.home),
  };
}

export default async function HomePage() {
  const { tenant, locale } = await currentSite();
  const t = await getTranslations('home');
  const tMode = await getTranslations('colorMode');
  const rate = {
    value: { amount: 48_500, currency: tenant.currency },
    locale: locales[locale].format,
  };
  return (
    <Layout
      content={
        <LayoutContent role="main">
          <VStack gap={4} hAlign="start">
            <Heading level={1}>{tenant.name}</Heading>
            <Text type="large">{t('tagline')}</Text>
            <VStack gap={1} xstyle={styles.rate}>
              <Text type="supporting">{t('exampleRate')}</Text>
              <Money {...rate} type="large" />
              <Text type="supporting">
                {t.rich('exampleRental', {
                  ...exampleRental,
                  rate: () => <Money {...rate} type="inherit" />,
                })}
              </Text>
            </VStack>
            <ColorModeSwitch
              label={tMode('label')}
              options={{ light: tMode('light'), dark: tMode('dark'), system: tMode('system') }}
            />
            <LanguageSwitch page={routes.home} current={locale} offered={tenant.locales} />
            <Link href="https://github.com/KhaledSaeed18/gaffyard" isExternalLink>
              {t('sourceCode')}
            </Link>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
