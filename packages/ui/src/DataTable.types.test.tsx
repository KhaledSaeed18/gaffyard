import { EmptyState } from '@astryxdesign/core/EmptyState';
import { describe, expect, it, vi } from 'vitest';
import { renderInTheme } from '../test/render';
import { DataTable, type DataTableColumn, type DataTableSort } from './DataTable';

/** Calls as a page writes them. `tsc` decides here; the tests only show that the values work too. */
interface Location {
  readonly id: string;
}
type SortKey = 'name' | 'city';

const required = {
  label: 'Locations',
  rows: [{ id: 'loc_1' }],
  getRowId: ({ id }: Location) => id,
  loadingLabel: 'Loading locations',
  emptyState: <EmptyState title="No locations yet" headingLevel={2} />,
};
const renderCell = ({ id }: Location) => id;
const plain: readonly DataTableColumn<Location>[] = [{ key: 'name', header: 'Name', renderCell }];
const query: { readonly isError: boolean; readonly data?: { readonly total?: number } } = {
  isError: false,
};

describe('types of DataTable', () => {
  it('takes values that may be undefined', async () => {
    const retry = query.isError ? { label: 'Try again', onRetry: vi.fn() } : undefined;
    const screen = await renderInTheme(
      <DataTable
        {...required}
        columns={plain}
        error={query.isError ? { title: 'Failed', description: undefined, retry } : undefined}
        isRefreshing={undefined}
        sorting={undefined}
        pagination={{
          page: 1,
          pageSize: 10,
          hasMore: false,
          totalItems: query.data?.total,
          onPageChange: vi.fn(),
        }}
      />,
    );
    await expect.element(screen.getByRole('table')).toBeVisible();
  });

  it('takes a setter for a union of sort keys, and no other key', async () => {
    const setSort: (sort: DataTableSort<SortKey> | undefined) => void = vi.fn();
    const screen = await renderInTheme(
      <DataTable
        {...required}
        columns={[
          { key: 'name', header: 'Name', sortKey: 'name', renderCell },
          // @ts-expect-error: the server has no order with this name
          { key: 'size', header: 'Size', sortKey: 'size', renderCell },
        ]}
        sorting={{ sort: undefined, onChange: setSort }}
      />,
    );
    await screen.getByRole('button', { name: 'Name' }).click();
    expect(setSort).toHaveBeenLastCalledWith({ key: 'name', direction: 'ascending' });
  });
});
