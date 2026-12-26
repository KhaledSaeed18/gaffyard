import type { ReactNode } from 'react';
import { currentSite } from '@/shared/tenant/current-tenant';
import { intlConfig } from './intl-config';
import { MessagesProvider } from './messages-provider';

type Messages = ReturnType<typeof intlConfig>['messages'];

interface ClientMessagesProps {
  /** Only what the client components below need, because each visitor loads these texts (DEC-46). */
  readonly namespaces: readonly (keyof Messages)[];
  readonly children: ReactNode;
}

/** Gives client components `useTranslations` for some namespaces of the catalogue of the page. */
export async function ClientMessages({ namespaces, children }: ClientMessagesProps) {
  const { tenant, locale: pageLocale } = await currentSite();
  const { locale, timeZone, formats, messages } = intlConfig(pageLocale, tenant.timeZone);
  return (
    <MessagesProvider
      locale={locale}
      timeZone={timeZone}
      formats={formats}
      messages={Object.fromEntries(namespaces.map((name) => [name, messages[name]]))}
    >
      {children}
    </MessagesProvider>
  );
}
