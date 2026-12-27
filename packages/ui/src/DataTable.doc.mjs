/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: 'component',
  name: 'DataTable',
  displayName: 'Data Table',
  import: '@gaffyard/ui/DataTable',
  category: 'Table & List',
  keywords: ['data grid', 'record list', 'sortable list'],
  usage: {
    description:
      'The table of every list of records, with its loading, empty, error and stale states, sorting and cursor pagination. The server sorts, filters and pages; the table shows the result.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep the sort order and the cursors of the pages so far in the URL. A page number is not enough, because a cursor leads forward only. Pass the rows of the query as they are (rules D4 and D7).',
      },
      {
        guidance: true,
        description:
          'Keep the old rows while others load, with `isRefreshing`. `rows` is `undefined` before the first answer only.',
      },
      {
        guidance: true,
        description:
          'Open a record through a Link in its main cell. A row has no click handler of its own.',
      },
      {
        guidance: false,
        description: 'Render a number, an amount or a date without its formatter (rule I2).',
      },
    ],
    accessibility: [
      {
        name: 'Sorting',
        category: 'Keyboard',
        description:
          'Each sortable header has one button, reached with Tab. The header says the current order.',
      },
      {
        name: 'States',
        category: 'Semantics',
        description:
          'Loading is announced politely, an error at once. While rows load, the table is marked as busy. With pages, each row knows its number in the whole list, as long as that is certain.',
      },
      {
        name: 'Focus',
        category: 'Keyboard',
        description:
          'The focus stays when the content changes: on the page button that was pressed, or on the table as a whole when the focused control is gone, for example after trying again.',
      },
      {
        name: 'Narrow screens',
        category: 'Keyboard',
        description:
          'A table that is wider than its place scrolls in a region that can be focused, so arrow keys work there.',
      },
    ],
  },
  props: [
    {
      name: 'label',
      type: 'string',
      required: true,
      description: 'Accessible name of the table: `Locations`.',
    },
    {
      name: 'columns',
      type: 'readonly DataTableColumn<Row, NoInfer<SortKey>>[]',
      required: true,
      description:
        '`key`, `header` and `renderCell(row)`; optional `width` (from `proportional()` or `pixel()` of the Astryx Table), `align`, `sortKey` for a column that can be sorted, and `isHeaderHidden` for a column of buttons.',
    },
    {
      name: 'rows',
      type: 'readonly Row[] | undefined',
      required: true,
      description:
        'One page of rows, sorted and filtered by the server. `undefined` until the first answer, which shows placeholders. The first rows are drawn in small steps, so the page answers meanwhile.',
    },
    {
      name: 'getRowId',
      type: '(row: Row) => string',
      required: true,
      description: 'The id of a row.',
    },
    {
      name: 'loadingLabel',
      type: 'string',
      required: true,
      description: 'Announced while rows load: `Loading locations`.',
    },
    {
      name: 'emptyState',
      type: 'ReactElement',
      required: true,
      description:
        'An `EmptyState` that says why there are no rows, with `headingLevel={2}` below the title of a page. No records yet and no match for the filters are two different texts.',
    },
    {
      name: 'isRefreshing',
      type: 'boolean | undefined',
      default: 'false',
      description: 'While other rows are on their way and the old ones stay visible.',
    },
    {
      name: 'error',
      type: 'ErrorStateProps',
      description:
        'The props of `ErrorState`. It takes the place of the table when `rows` is undefined, and stands above the old rows otherwise. The pagination stays in both cases.',
    },
    {
      name: 'sorting',
      type: '{ sort: DataTableSort<SortKey> | undefined; onChange: (sort: DataTableSort<SortKey> | undefined) => void }',
      description:
        'The order of `rows` as `{ key, direction }`, with the `sortKey` of a column, and what a header button changes. `undefined` is the order of the server.',
    },
    {
      name: 'pagination',
      type: '{ page: number; pageSize: number; hasMore: boolean; totalItems?: number; onPageChange: (page: number) => void }',
      description:
        'For cursor pagination: `onPageChange` gets the number of the page before or after the current one. The caller finds the cursor for it. The buttons do nothing while rows load. `hasMore` is false when the server sent no next cursor, and it alone decides whether there is a next page. `totalItems` is for the text `11–20 of 27`, which is left out when rows came or went and the numbers contradict each other.',
    },
  ],
};
