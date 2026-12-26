import { type Locator, page } from 'vitest/browser';

/** The text in a toast. The live region has the same text for a moment, outside the page. */
export function toast(text: string | RegExp): Locator {
  return page.getByRole('region', { name: 'Notifications' }).getByText(text);
}
