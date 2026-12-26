'use client';

import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import type { Locale } from '@gaffyard/contracts/locale';
import { useEffect, useSyncExternalStore } from 'react';
import { isLocale, locales } from '@/shared/i18n/locales';
import { globalErrorTexts } from '@/shared/i18n/messages/global-error';
import { reportError } from '@/shared/reporting/report-error';
import type { ErrorPageProps } from '@/shared/shell/area-error';
import { correlationIdOf } from '@/shared/shell/correlation-id';

/** The language is in the address. The HTML of this page is the same for every address, so in English. */
function localeOfAddress(): Locale {
  const [, segment = ''] = window.location.pathname.split('/');
  return isLocale(segment) ? segment : 'en';
}
const neverChanges = () => () => undefined;

/**
 * The last resort: a shell or the root layout itself failed. Next.js replaces the whole document with
 * this, so there is no theme and maybe no stylesheet, and the page has to make sense without them.
 */
export default function GlobalError({ error, retry }: ErrorPageProps) {
  const locale = useSyncExternalStore(neverChanges, localeOfAddress, () => 'en' as const);
  const texts = globalErrorTexts[locale];
  const correlationId = correlationIdOf(error);
  useEffect(() => reportError(error), [error]);
  return (
    <html lang={locales[locale].lang} dir={locales[locale].dir}>
      <body>
        <title>{texts.title}</title>
        <Heading level={1}>{texts.title}</Heading>
        <Text display="block">{texts.description}</Text>
        {correlationId && (
          <Text display="block">
            {texts.reference} <bdi>{correlationId}</bdi>
          </Text>
        )}
        <Button label={texts.retry} onClick={() => retry()} />
      </body>
    </html>
  );
}
