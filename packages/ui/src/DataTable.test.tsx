import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { announcements, describeAccessibility, renderInTheme } from '../test/render';
import { DataTable, type DataTableProps, type DataTableSort } from './DataTable';

interface Location {
  readonly id: string;
  readonly name: string;
  readonly city: string;
}

const rows: readonly Location[] = [
  { id: 'loc_1', name: 'Main warehouse', city: 'Los Angeles' },
  { id: 'loc_2', name: 'Burbank counter', city: 'Burbank' },
];

type SortKey = 'name';

const table: DataTableProps<Location, SortKey> = {
  label: 'Locations',
  columns: [
    {
      key: 'name',
      header: 'Name',
      width: proportional(1, { minWidth: 200 }),
      sortKey: 'name',
      renderCell: ({ name }) => <Text>{name}</Text>,
    },
    {
      key: 'city',
      header: 'City',
      width: proportional(1, { minWidth: 200 }),
      renderCell: ({ city }) => <Text>{city}</Text>,
    },
    {
      key: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      renderCell: () => <Text>Edit</Text>,
    },
  ],
  rows,
  getRowId: ({ id }) => id,
  loadingLabel: 'Loading locations',
  emptyState: <EmptyState title="No locations yet" headingLevel={2} />,
};
const error = {
  title: 'Locations could not be loaded',
  retry: { label: 'Try again', onRetry: vi.fn() },
};
const onPageChange = vi.fn();
const sorting = { sort: { key: 'name', direction: 'ascending' }, onChange: vi.fn() } as const;

function SortedTable({
  onChange,
}: {
  onChange: (sort: DataTableSort<SortKey> | undefined) => void;
}) {
  const [sort, setSort] = useState<DataTableSort<SortKey>>();
  return (
    <DataTable
      {...table}
      sorting={{
        sort,
        onChange: (next) => {
          onChange(next);
          setSort(next);
        },
      }}
    />
  );
}

function LoadingTable() {
  const [isLoaded, setIsLoaded] = useState(false);
  const pagination = { page: 1, pageSize: 2, hasMore: true, totalItems: 5, onPageChange };
  return (
    <>
      <Button label="Load" onClick={() => setIsLoaded(true)} />
      <DataTable {...table} rows={isLoaded ? rows : undefined} pagination={pagination} />
    </>
  );
}

describe('DataTable', () => {
  // Wide enough for all columns.
  beforeEach(() => page.viewport(1024, 600));

  it('shows the rows as they come, with a name for the table and for each column', async () => {
    const screen = await renderInTheme(<DataTable {...table} />);
    await expect.element(screen.getByRole('table', { name: 'Locations' })).toBeVisible();
    const headers = screen.getByRole('columnheader').elements();
    expect(headers.map(({ textContent }) => textContent)).toEqual(['Name', 'City', 'Actions']);
    const cells = screen.getByRole('cell').elements();
    expect(cells.map(({ textContent }) => textContent)).toEqual([
      ...['Main warehouse', 'Los Angeles', 'Edit'],
      ...['Burbank counter', 'Burbank', 'Edit'],
    ]);
    expect(screen.getByRole('button').elements()).toEqual([]);
  });

  describe('states', () => {
    it('keeps the headers in place while the first rows load, and announces it', async () => {
      const screen = await renderInTheme(<DataTable {...table} rows={undefined} />);
      await expect.poll(announcements).toContain('Loading locations');
      const header = () => screen.getByRole('columnheader', { name: 'City' }).element();
      const before = header().getBoundingClientRect();
      const busy = () => screen.getByRole('table').element().getAttribute('aria-busy');
      expect(busy()).toBe('true');
      expect(screen.getByText('No locations yet').elements()).toEqual([]);

      await screen.rerender(<DataTable {...table} />);
      await expect.element(screen.getByText('Main warehouse')).toBeVisible();
      expect(header().getBoundingClientRect()).toEqual(before);
      expect(busy()).toBe('false');
    });

    it('draws the first rows without holding up the page, and the count with them', async () => {
      await renderInTheme(<LoadingTable />);
      // What React does at once ends here. The rows are not part of it.
      const button = page.getByRole('button', { name: 'Load' }).element();
      flushSync(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));
      const element = page.getByRole('table').element();
      expect(element.getAttribute('aria-busy')).toBe('true');
      expect(page.getByText(/ of 5$/).elements()).toEqual([]);
      await expect.element(page.getByText('Main warehouse')).toBeVisible();
      await expect.element(page.getByText('1–2 of 5')).toBeVisible();
    });

    it('keeps the old rows in place while other rows load', async () => {
      const screen = await renderInTheme(<DataTable {...table} />);
      const top = () => screen.getByText('Main warehouse').element().getBoundingClientRect().top;
      const before = top();
      await screen.rerender(<DataTable {...table} isRefreshing />);
      await expect
        .element(screen.getByRole('progressbar', { name: 'Loading locations' }))
        .toBeVisible();
      expect(top()).toBe(before);
    });

    it('says why it is empty', async () => {
      const screen = await renderInTheme(<DataTable {...table} rows={[]} />);
      await expect.element(screen.getByText('No locations yet')).toBeVisible();
    });

    it('shows an error in place of a table without rows', async () => {
      // A label of its own, because the message of the test before is still there for a moment.
      const loadingLabel = 'Loading after an error';
      const screen = await renderInTheme(
        <DataTable {...table} loadingLabel={loadingLabel} rows={undefined} error={error} />,
      );
      await expect
        .element(screen.getByRole('alert').filter({ hasText: error.title }))
        .toBeVisible();
      expect(screen.getByRole('table').elements()).toEqual([]);
      expect(announcements()).not.toContain(loadingLabel);
    });

    it('keeps the old rows when the next ones fail', async () => {
      const screen = await renderInTheme(<DataTable {...table} error={error} />);
      await expect
        .element(screen.getByRole('alert').filter({ hasText: error.title }))
        .toBeVisible();
      await expect.element(screen.getByText('Main warehouse')).toBeVisible();
    });
  });

  it('sorts by keyboard, says the order in the header, and leaves the rows to the server', async () => {
    const onChange = vi.fn();
    const screen = await renderInTheme(<SortedTable onChange={onChange} />);
    const name = screen.getByRole('columnheader', { name: 'Name' });
    // Only the sortable column has a button.
    expect(screen.getByRole('button').elements()).toHaveLength(1);
    await userEvent.tab();
    for (const direction of ['ascending', 'descending'] as const) {
      await userEvent.keyboard('{Enter}');
      await expect.element(name).toHaveAttribute('aria-sort', direction);
      expect(onChange).toHaveBeenLastCalledWith({ key: 'name', direction });
    }
    expect(screen.getByRole('cell').first().element().textContent).toBe('Main warehouse');
  });

  describe('pagination', () => {
    const pagination = { page: 2, pageSize: 2, hasMore: true, onPageChange };
    const button = (screen: Awaited<ReturnType<typeof renderInTheme>>, name: string) =>
      screen.getByRole('button', { name });
    beforeEach(() => onPageChange.mockClear());

    it('moves one page at a time, with and without a total', async () => {
      const screen = await renderInTheme(<DataTable {...table} pagination={pagination} />);
      await button(screen, 'Go to next page').click();
      expect(onPageChange).toHaveBeenLastCalledWith(3);
      await button(screen, 'Go to previous page').click();
      expect(onPageChange).toHaveBeenLastCalledWith(1);

      const withTotal = { ...pagination, totalItems: 9 };
      await screen.rerender(<DataTable {...table} pagination={withTotal} />);
      await expect.element(screen.getByRole('navigation')).toHaveTextContent('3–4 of 9');
      expect(screen.getByRole('table').element().getAttribute('aria-rowcount')).toBe('9');
      expect(screen.getByRole('row').nth(1).element().getAttribute('aria-rowindex')).toBe('3');
    });

    it.each([
      ['rows in front of it are gone', { page: 2, hasMore: true, totalItems: 4 }, true],
      ['rows in front of it are new', { page: 3, hasMore: false, totalItems: 9 }, false],
      ['every row is gone', { page: 3, hasMore: false, totalItems: 3 }, false],
    ])('goes by the cursor and names no place when %s', async (_, numbers, canGoOn) => {
      const screen = await renderInTheme(
        <DataTable {...table} pagination={{ ...pagination, ...numbers }} />,
      );
      await expect.element(button(screen, 'Go to previous page')).toBeVisible();
      expect(screen.getByRole('navigation').element().textContent).toBe('');
      expect(screen.getByRole('table').element().hasAttribute('aria-rowcount')).toBe(false);
      expect(screen.getByRole('row').nth(1).element().hasAttribute('aria-rowindex')).toBe(false);
      button(screen, 'Go to next page')
        .element()
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(onPageChange.mock.calls).toEqual(canGoOn ? [[3]] : []);
    });

    it('keeps the count while the rows of another page are still there', async () => {
      const last = { ...pagination, page: 5, hasMore: false, totalItems: 9 };
      const screen = await renderInTheme(
        <DataTable {...table} isRefreshing pagination={{ ...last, hasMore: true }} />,
      );
      await expect.element(screen.getByRole('navigation')).toHaveTextContent('9–9 of 9');
      await screen.rerender(<DataTable {...table} rows={rows.slice(0, 1)} pagination={last} />);
      await expect.element(screen.getByRole('navigation')).toHaveTextContent('9–9 of 9');
    });

    it.each([
      ['forward to the last page', 'Go to next page', { page: 3, hasMore: false }],
      ['back to the first page', 'Go to previous page', { page: 1, hasMore: true }],
      ['back to the only page left', 'Go to previous page', { page: 1, hasMore: false }],
    ])('keeps the focus on the button: %s', async (_, name, next) => {
      const screen = await renderInTheme(<DataTable {...table} pagination={pagination} />);
      const pressed = button(screen, name).element();
      await userEvent.click(pressed);
      for (const rowsOfNext of [undefined, rows]) {
        await screen.rerender(
          <DataTable {...table} rows={rowsOfNext} pagination={{ ...pagination, ...next }} />,
        );
        expect(document.activeElement).toBe(pressed);
      }
    });

    it.each([
      ['the first rows load', { rows: undefined }],
      ['other rows load', { isRefreshing: true }],
    ])('ignores the buttons while %s', async (_, state) => {
      const screen = await renderInTheme(
        <DataTable {...table} {...state} pagination={pagination} />,
      );
      button(screen, 'Go to next page').element().focus();
      await userEvent.keyboard('{Enter}');
      expect(onPageChange).not.toHaveBeenCalled();
    });

    it('leaves the way back when a page cannot be loaded', async () => {
      const screen = await renderInTheme(
        <DataTable
          {...table}
          rows={undefined}
          error={error}
          pagination={{ ...pagination, page: 3, hasMore: false }}
        />,
      );
      await button(screen, 'Go to previous page').click();
      expect(onPageChange).toHaveBeenLastCalledWith(2);
    });

    it('has as many placeholders as rows, up to ten', async () => {
      const loading = (pageSize: number) => (
        <DataTable {...table} rows={undefined} pagination={{ ...pagination, pageSize }} />
      );
      const screen = await renderInTheme(loading(3));
      const headerRow = 1;
      expect(screen.getByRole('row').elements()).toHaveLength(headerRow + 3);
      await screen.rerender(loading(50));
      expect(screen.getByRole('row').elements()).toHaveLength(headerRow + 10);
    });
  });

  it('keeps the focus in the table when trying again works, or fails again', async () => {
    const screen = await renderInTheme(<DataTable {...table} rows={undefined} error={error} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }).element());
    const region = screen.getByRole('group', { name: 'Locations' }).first().element();
    await screen.rerender(<DataTable {...table} rows={undefined} />);
    expect(document.activeElement).toBe(region);
    await screen.rerender(<DataTable {...table} rows={undefined} error={error} />);
    expect(document.activeElement).toBe(region);
    await screen.rerender(<DataTable {...table} />);
    expect(document.activeElement).toBe(region);
  });

  it('does not take the focus from the rest of the page', async () => {
    const screen = await renderInTheme(<DataTable {...table} rows={undefined} error={error} />);
    await screen.rerender(<DataTable {...table} />);
    expect(document.activeElement).toBe(document.body);
  });

  /** A page renders again for many reasons. Without the React Compiler every cell would, too. */
  it('does not render the cells again when nothing of the table changed', async () => {
    const renderCell = vi.fn(({ name }: Location) => <Text>{name}</Text>);
    const columns = [{ key: 'name', header: 'Name', renderCell }];
    const screen = await renderInTheme(<DataTable {...table} columns={columns} />);
    const { length } = renderCell.mock.calls;
    expect(length).toBeGreaterThan(0);
    await screen.rerender(<DataTable {...table} columns={columns} />);
    expect(renderCell).toHaveBeenCalledTimes(length);
  });

  it.each([
    ['ltr', 'en'],
    ['rtl', 'ar'],
  ] as const)(
    'scrolls inside the page on a narrow screen, by keyboard, in %s',
    async (dir, locale) => {
      await page.viewport(320, 600);
      const screen = await renderInTheme(<DataTable {...table} />, { mode: 'light', dir, locale });
      const first = screen.getByRole('columnheader', { name: 'Name' }).element();
      const second = screen.getByRole('columnheader', { name: 'City' }).element();
      const isBefore = first.getBoundingClientRect().left < second.getBoundingClientRect().left;
      expect(isBefore).toBe(dir === 'ltr');
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);

      // The table makes the region focusable once it has measured itself.
      const region = screen.getByRole('group', { name: 'Locations' }).nth(1);
      await expect.element(region).toHaveAttribute('tabindex', '0');
      const start = first.getBoundingClientRect().left;
      await userEvent.tab();
      await userEvent.keyboard(dir === 'ltr' ? '{ArrowRight>3/}' : '{ArrowLeft>3/}');
      await expect
        .poll(() => Math.abs(first.getBoundingClientRect().left - start))
        .toBeGreaterThan(0);
    },
  );

  it.each([
    ['en', 'Los Angeles'],
    ['ar', 'المستودع الرئيسي'],
  ] as const)('does not break words on a narrow screen: %s', async (locale, text) => {
    await page.viewport(320, 600);
    const columns = ['a', 'b', 'c', 'd', 'e', 'f'].map((key) => ({
      key,
      header: 'المدينة',
      renderCell: () => <Text>{text}</Text>,
    }));
    const dir = locale === 'ar' ? 'rtl' : 'ltr';
    const screen = await renderInTheme(<DataTable {...table} columns={columns} />, {
      mode: 'light',
      dir,
      locale,
    });
    for (const word of screen.getByText(text).elements()) {
      const lines = Math.round(word.getBoundingClientRect().height / 20);
      expect(lines).toBeLessThanOrEqual(text.split(' ').length);
    }
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  });

  describeAccessibility({
    rows: (
      <DataTable
        {...table}
        sorting={sorting}
        pagination={{ page: 2, pageSize: 2, hasMore: true, totalItems: 9, onPageChange }}
      />
    ),
    loading: <DataTable {...table} rows={undefined} />,
    'loading other rows': <DataTable {...table} isRefreshing />,
    empty: <DataTable {...table} rows={[]} />,
    error: <DataTable {...table} rows={undefined} error={error} />,
    'error with old rows': <DataTable {...table} error={error} />,
  });
});
