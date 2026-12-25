import { Button } from '@astryxdesign/core/Button';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { describeAccessibility, renderInTheme } from '../test/render';
import { PageHeader } from './PageHeader';

const header = (
  <PageHeader
    title="Locations"
    description="Where equipment is stored."
    actions={<Button label="Add location" />}
  />
);

describe('PageHeader', () => {
  it('has the title as the level 1 heading, before the actions', async () => {
    const screen = await renderInTheme(header);
    const title = screen.getByRole('heading', { level: 1, name: 'Locations' }).element();
    const action = screen.getByRole('button', { name: 'Add location' }).element();
    expect(title.compareDocumentPosition(action)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it.each([
    ['ltr', 'en'],
    ['rtl', 'ar'],
  ] as const)('puts the actions at the end of the line in %s', async (dir, locale) => {
    const screen = await renderInTheme(header, { mode: 'light', dir, locale });
    const title = screen.getByRole('heading').element().getBoundingClientRect();
    const action = screen.getByRole('button').element().getBoundingClientRect();
    expect(action.left > title.left).toBe(dir === 'ltr');
  });

  it('puts the actions below a title that needs the whole line', async () => {
    await page.viewport(320, 600);
    const screen = await renderInTheme(
      <PageHeader title="Subrentals and transfers" actions={<Button label="Add a location" />} />,
    );
    const title = screen.getByRole('heading').element().getBoundingClientRect();
    const action = screen.getByRole('button').element().getBoundingClientRect();
    expect(action.top).toBeGreaterThanOrEqual(title.bottom);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  });

  describeAccessibility({ header });
});
