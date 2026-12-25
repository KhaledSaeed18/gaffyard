import { EmptyState } from '@astryxdesign/core/EmptyState';
import { proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { useState } from 'react';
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

const table: DataTableProps<Location> = {
  label: 'Locations',
  columns: [
    {
      key: 'name',
      header: 'Name',
      width: proportional(1, { minWidth: 200 }),
      isSortable: true,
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
  emptyState: <EmptyState title="No locations yet" />,
};
const error = {
  title: 'Locations could not be loaded',
  retry: { label: 'Try again', onRetry: vi.fn() },
};
const onPageChange = vi.fn();
const sorting = { sort: { key: 'name', direction: 'ascending' }, onChange: vi.fn() } as const;

function SortedTable({ onChange }: { onChange: (sort: DataTableSort | undefined) => void }) {
  const [sort, setSort] = useState<DataTableSort>();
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
      await expect.poll(announcements).not.toContain('Loading locations');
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
      const screen = await renderInTheme(<DataTable {...table} rows={undefined} error={error} />);
      await expect
        .element(screen.getByRole('alert').filter({ hasText: error.title }))
        .toBeVisible();
      expect(screen.getByRole('table').elements()).toEqual([]);
      expect(announcements()).not.toContain('Loading locations');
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
    it('moves one page at a time, with and without a total', async () => {
      const pagination = { page: 2, pageSize: 2, hasMore: true, onPageChange };
      const screen = await renderInTheme(<DataTable {...table} pagination={pagination} />);
      await screen.getByRole('button', { name: 'Go to next page' }).click();
      expect(onPageChange).toHaveBeenLastCalledWith(3);
      await screen.getByRole('button', { name: 'Go to previous page' }).click();
      expect(onPageChange).toHaveBeenLastCalledWith(1);

      const withTotal = { ...pagination, totalItems: 9 };
      await screen.rerender(<DataTable {...table} pagination={withTotal} />);
      await expect.element(screen.getByRole('navigation')).toHaveTextContent('3–4 of 9');
      expect(screen.getByRole('table').element().getAttribute('aria-rowcount')).toBe('9');
      expect(screen.getByRole('row').nth(1).element().getAttribute('aria-rowindex')).toBe('3');
    });

    it('keeps the focus when the rows of the next page are not there yet', async () => {
      const pagination = { page: 2, pageSize: 2, hasMore: true, onPageChange };
      const screen = await renderInTheme(<DataTable {...table} pagination={pagination} />);
      const next = screen.getByRole('button', { name: 'Go to next page' });
      await next.click();
      await screen.rerender(
        <DataTable {...table} rows={undefined} pagination={{ ...pagination, page: 3 }} />,
      );
      expect(document.activeElement).toBe(next.element());
    });

    it('ends at the last page, and is not there for a single one', async () => {
      const last = { page: 2, pageSize: 2, hasMore: false, onPageChange };
      const screen = await renderInTheme(<DataTable {...table} pagination={last} />);
      await expect.element(screen.getByRole('button', { name: 'Go to next page' })).toBeDisabled();
      await screen.rerender(<DataTable {...table} pagination={{ ...last, page: 1 }} />);
      expect(screen.getByRole('navigation').elements()).toEqual([]);
    });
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
      const region = screen.getByRole('group', { name: 'Locations' });
      await expect.element(region).toHaveAttribute('tabindex', '0');
      const start = first.getBoundingClientRect().left;
      await userEvent.tab();
      await userEvent.keyboard(dir === 'ltr' ? '{ArrowRight>3/}' : '{ArrowLeft>3/}');
      await expect
        .poll(() => Math.abs(first.getBoundingClientRect().left - start))
        .toBeGreaterThan(0);
    },
  );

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
