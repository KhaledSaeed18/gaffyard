'use client';

import { type IntlError, NextIntlClientProvider } from 'next-intl';
import type { ComponentProps } from 'react';

type MessagesProviderProps = Required<
  Pick<
    ComponentProps<typeof NextIntlClientProvider>,
    'locale' | 'timeZone' | 'formats' | 'messages' | 'children'
  >
>;

/**
 * For `ClientMessages` only. The provider of next-intl takes what a page leaves out from the server, and
 * for messages that is every catalogue entry, so all of it is required here. A function cannot come
 * from the server, so the handler of errors is set in the browser.
 */
export function MessagesProvider(props: MessagesProviderProps) {
  return <NextIntlClientProvider {...props} onError={fail} />;
}

/** As on the server: a message that is missing is a bug and not a text for a visitor. */
function fail(error: IntlError): never {
  throw error;
}
