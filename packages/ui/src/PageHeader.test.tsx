import { Button } from '@astryxdesign/core/Button';
import { createRef } from 'react';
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

  it('keeps the description with the title when the actions go below', async () => {
    await page.viewport(320, 600);
    const screen = await renderInTheme(
      <PageHeader
        title="Locations"
        description="Where equipment is stored."
        actions={
          <>
            <Button label="Export" />
            <Button label="Add location" />
          </>
        }
      />,
    );
    const boxOf = (locator: { element: () => Element }) =>
      locator.element().getBoundingClientRect();
    const title = boxOf(screen.getByRole('heading'));
    const description = boxOf(screen.getByText('Where equipment is stored.'));
    const action = boxOf(screen.getByRole('button', { name: 'Export' }));
    expect(description.top - title.bottom).toBeLessThan(action.top - description.bottom);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  });

  it('lets the title take the focus', async () => {
    const ref = createRef<HTMLHeadingElement>();
    await renderInTheme(<PageHeader title="Locations" ref={ref} />);
    ref.current?.focus();
    expect(document.activeElement).toBe(ref.current);
  });

  describeAccessibility({ header });
});
