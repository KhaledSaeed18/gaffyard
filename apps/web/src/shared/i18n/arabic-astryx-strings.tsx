'use client';

import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import arabic from '@astryxdesign/core/locales/ar-SA.generated.js';
import type { ReactNode } from 'react';
import { arabicAstryxOverrides } from './arabic-astryx-overrides';
import { locales } from './locales';

/** Astryx looks the locale up without its region, so its `ar-SA` is registered as `ar` (DEC-28). */
const messages = { ar: { ...arabic, ...arabicAstryxOverrides } };

export function ArabicAstryxStrings({ children }: { readonly children: ReactNode }) {
  return (
    <InternationalizationProvider locale={locales.ar.format} messages={messages}>
      {children}
    </InternationalizationProvider>
  );
}
