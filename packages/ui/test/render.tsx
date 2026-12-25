import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import arabic from '@astryxdesign/core/locales/ar-SA.generated.js';
import { type DefinedTheme, Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import type { ReactNode } from 'react';
import { describe, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { expectAccessible } from './expect-accessible';

export interface Look {
  readonly mode: 'light' | 'dark';
  readonly locale: 'en' | 'ar';
  readonly dir: 'ltr' | 'rtl';
  readonly theme?: DefinedTheme;
}

const english: Look = { mode: 'light', locale: 'en', dir: 'ltr' };
const looks: readonly Look[] = [
  english,
  { mode: 'light', locale: 'ar', dir: 'rtl' },
  { mode: 'dark', locale: 'en', dir: 'ltr' },
  { mode: 'dark', locale: 'ar', dir: 'rtl' },
];

function Frame({ look, children }: { look: Look; children: ReactNode }) {
  return (
    <InternationalizationProvider locale={look.locale} messages={{ ar: arabic }}>
      <Theme theme={look.theme ?? neutralTheme} mode={look.mode}>
        {children}
      </Theme>
    </InternationalizationProvider>
  );
}

/** Renders in a theme, on a document with the direction and the background that a page has. */
export async function renderInTheme(children: ReactNode, look = english) {
  document.documentElement.dir = look.dir;
  document.documentElement.lang = look.locale;
  document.body.style.backgroundColor = 'var(--color-background-body)';
  const screen = await render(<Frame look={look}>{children}</Frame>);
  return {
    ...screen,
    rerender: (next: ReactNode) => screen.rerender(<Frame look={look}>{next}</Frame>),
  };
}

/** Axe on each state, in both colour modes and both directions. */
export function describeAccessibility(states: Readonly<Record<string, ReactNode>>) {
  describe.each(looks)('in $mode mode, $dir', (look) => {
    it.each(Object.entries(states))('has no accessibility violations: %s', async (_, state) => {
      const { container } = await renderInTheme(state, look);
      await expectAccessible(container);
    });
  });
}

/** What the page tells screen readers without moving the focus. */
export function announcements(): string {
  return [...document.querySelectorAll('[aria-live]')]
    .map(({ textContent }) => textContent)
    .join('\n');
}
