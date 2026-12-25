'use client';

/**
 * The one inline script of the project, from the Next.js guide "How to prevent flash before
 * hydration". The browser runs it while it parses the HTML; rendered by React in the browser it is
 * inert, because React reports a script that it cannot run.
 */
export function InlineScript({ code }: { code: string }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}
