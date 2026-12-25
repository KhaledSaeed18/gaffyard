'use client';

import type { Locale } from '@gaffyard/contracts/locale';
import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

const ArabicAstryxStrings = dynamic(
  async () => (await import('./arabic-astryx-strings')).ArabicAstryxStrings,
);

interface AstryxStringsProps {
  readonly locale: Locale;
  readonly children: ReactNode;
}

/**
 * The built-in strings of Astryx, such as "opens in new tab". English is part of its components. The
 * catalogue of another language is a script of its own, which only the pages in that language load.
 */
export function AstryxStrings({ locale, children }: AstryxStringsProps) {
  switch (locale) {
    case 'en':
      return children;
    case 'ar':
      return <ArabicAstryxStrings>{children}</ArabicAstryxStrings>;
  }
}
