import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { spacingVars } from '@astryxdesign/core/theme/tokens.stylex';
import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';
import { LinkOnDemand } from '@/shared/lib/link-on-demand';
import { localePath, routes } from '@/shared/lib/routes';
import { currentSite } from '@/shared/tenant/current-tenant';
import { Preferences } from './preferences';
import { RouteFocus } from './route-focus';
import { ShellErrorTexts } from './shell-error-texts';
import { TenantHeading } from './tenant-heading';

const styles = stylex.create({
  // Clear of the notch and the home indicator, as `AppShell` is. The larger of the two sides is for both.
  page: {
    minHeight: '100dvh',
    paddingBlockStart: `max(${spacingVars['--spacing-4']}, env(safe-area-inset-top, 0px))`,
    paddingBlockEnd: `max(${spacingVars['--spacing-4']}, env(safe-area-inset-bottom, 0px))`,
    paddingInline: `max(${spacingVars['--spacing-4']}, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px))`,
  },
  main: { flexGrow: 1 },
});

/**
 * The frame of the pages around signing in, from the template `login`: one card in the middle, with the
 * name of the rental house above it. It has no navigation, so it goes without `AppShell`, which would be
 * the largest part of these pages (DEC-52).
 *
 * Widths (rule U12): the card is at most 440 px wide and shrinks with the window. The footer wraps.
 */
export async function AuthShell({ children }: { readonly children: ReactNode }) {
  const { tenant, locale } = await currentSite();
  return (
    <VStack xstyle={styles.page} gap={6}>
      <HStack role="banner" hAlign="center">
        <TenantHeading
          as={LinkOnDemand}
          name={tenant.name}
          href={localePath(locale, routes.home)}
        />
      </HStack>
      <RouteFocus locale={locale} />
      <Center role="main" tabIndex={-1} axis="both" xstyle={styles.main}>
        <Card padding={6} width="100%" maxWidth={440}>
          <ShellErrorTexts area="storefront">{children}</ShellErrorTexts>
        </Card>
      </Center>
      <HStack role="contentinfo" gap={6} hAlign="center" vAlign="end" wrap="wrap">
        <Preferences orientation="horizontal" />
      </HStack>
    </VStack>
  );
}
