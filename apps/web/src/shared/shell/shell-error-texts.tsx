import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { localePath } from '@/shared/lib/routes';
import { currentSite } from '@/shared/tenant/current-tenant';
import { type Area, navigation } from './areas';
import { ErrorTextsProvider } from './error-texts';

interface ShellErrorTextsProps {
  readonly area: Area;
  readonly children: ReactNode;
}

/** The texts for the `error.tsx` of an area, in the language of the page. */
export async function ShellErrorTexts({ area, children }: ShellErrorTextsProps) {
  const { locale } = await currentSite();
  const t = await getTranslations('error');
  const [home] = navigation[area];
  return (
    <ErrorTextsProvider
      texts={{
        title: t('title'),
        description: t('description'),
        retry: t('retry'),
        reference: t('reference'),
        home: { href: localePath(locale, home.page), label: t('home') },
      }}
    >
      {children}
    </ErrorTextsProvider>
  );
}
