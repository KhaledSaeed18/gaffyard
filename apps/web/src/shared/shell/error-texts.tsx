'use client';

import { createContext, type ReactNode, use } from 'react';

interface ErrorTexts {
  readonly title: string;
  readonly description: string;
  readonly retry: string;
  readonly reference: string;
  readonly home: { readonly href: string; readonly label: string };
}

const ErrorTextsContext = createContext<ErrorTexts | null>(null);

interface ErrorTextsProviderProps {
  readonly texts: ErrorTexts;
  readonly children: ReactNode;
}

/**
 * An `error.tsx` is a client component to which Next.js gives nothing but the error, so the shell leaves
 * the texts here. Only those of this one screen reach the browser (DEC-39).
 */
export function ErrorTextsProvider({ texts, children }: ErrorTextsProviderProps) {
  return <ErrorTextsContext value={texts}>{children}</ErrorTextsContext>;
}

export function useErrorTexts(): ErrorTexts {
  const texts = use(ErrorTextsContext);
  if (!texts) {
    throw new Error('useErrorTexts needs an ErrorTextsProvider above it');
  }
  return texts;
}
