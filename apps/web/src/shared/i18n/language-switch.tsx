'use client';

import { Link } from '@astryxdesign/core/Link';
import { HStack } from '@astryxdesign/core/Stack';
import type { Locale } from '@gaffyard/contracts/locale';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { LinkOnDemand } from '@/shared/lib/link-on-demand';
import { addressIn } from '@/shared/lib/routes';
import { usePagePath } from '@/shared/lib/use-page-path';

interface LanguageSwitchProps {
  readonly label: string;
  /** The other languages of the tenant. */
  readonly languages: readonly {
    readonly locale: Locale;
    readonly lang: string;
    readonly name: string;
  }[];
}

/**
 * Links to the same page in the other languages, with its query, because filters live in the URL. The
 * query is not known while Next.js prerenders, so the HTML has the links without it and the browser
 * adds it.
 */
export function LanguageSwitch(props: LanguageSwitchProps) {
  return (
    <Suspense fallback={<LinksToPage {...props} />}>
      <LinksToAddress {...props} />
    </Suspense>
  );
}

function LinksToPage(props: LanguageSwitchProps) {
  return <LanguageLinks {...props} page={usePagePath()} query="" />;
}

function LinksToAddress(props: LanguageSwitchProps) {
  return <LanguageLinks {...props} page={usePagePath()} query={useSearchParams().toString()} />;
}

interface LanguageLinksProps extends LanguageSwitchProps {
  readonly page: string;
  readonly query: string;
}

function LanguageLinks({ label, languages, page, query }: LanguageLinksProps) {
  return (
    <HStack gap={3} role="group" aria-label={label}>
      {languages.map(({ locale, lang, name }) => (
        <Link key={locale} as={LinkOnDemand} href={addressIn(locale, page, query)}>
          {/* Tells a screen reader which voice to use. Astryx's components take no `lang`. */}
          <bdi lang={lang}>{name}</bdi>
        </Link>
      ))}
    </HStack>
  );
}
