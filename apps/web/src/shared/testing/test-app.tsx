import { ToastViewport } from '@astryxdesign/core/Toast';
import { defineTheme, Theme } from '@astryxdesign/core/theme';
import type { Locale } from '@gaffyard/contracts/locale';
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from 'nuqs/adapters/testing';
import type { ReactNode } from 'react';
import { createQueryClient } from '@/shared/api/query-client';
import { intlConfig } from '@/shared/i18n/intl-config';
import { MessagesProvider } from '@/shared/i18n/messages-provider';
import { gaffyardTheme } from '@/themes/gaffyard/gaffyard.js';

/** Extends a preset, as the theme of a tenant does. Astryx adds the styles of such a theme itself. */
const testTheme = defineTheme({ name: 'test', extends: gaffyardTheme });

interface TestAppProps {
  readonly locale?: Locale;
  /** The query string of the page, such as `?sort=-name`. */
  readonly search?: string;
  readonly onUrlUpdate?: OnUrlUpdateFunction;
  /** Pass one to look into the cache or to fill it. */
  readonly client?: QueryClient;
  readonly children: ReactNode;
}

/** What a page has around a feature, for component tests. The tenant is in Dubai. */
export function TestApp({
  locale: pageLocale = 'en',
  search = '',
  onUrlUpdate = () => undefined,
  client = createQueryClient(),
  children,
}: TestAppProps) {
  const { locale, timeZone, formats, messages } = intlConfig(pageLocale, 'Asia/Dubai');
  return (
    <Theme theme={testTheme}>
      <QueryClientProvider client={client}>
        <NuqsTestingAdapter searchParams={search} onUrlUpdate={onUrlUpdate} hasMemory>
          <MessagesProvider
            locale={locale}
            timeZone={timeZone}
            formats={formats}
            messages={messages}
          >
            {/* Goes with the test, and with it the toasts, which would cover the next one. */}
            <ToastViewport>{children}</ToastViewport>
          </MessagesProvider>
        </NuqsTestingAdapter>
      </QueryClientProvider>
    </Theme>
  );
}
