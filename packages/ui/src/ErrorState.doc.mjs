/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: 'component',
  name: 'ErrorState',
  displayName: 'Error State',
  import: '@gaffyard/ui/ErrorState',
  category: 'Feedback & Status',
  keywords: ['load failed', 'try again', 'retry'],
  usage: {
    description:
      'Stands in for content that failed to load, with a button to try again. Use the error prop of DataTable for a table, and the status of an input for a field.',
    bestPractices: [
      {
        guidance: true,
        description: 'Choose the text by the code of the error, never from its message.',
      },
    ],
    accessibility: [
      {
        name: 'Announcement',
        category: 'Semantics',
        description:
          'The title and the description are an alert, so a screen reader reads them as soon as they appear.',
      },
      {
        name: 'Retry',
        category: 'Keyboard',
        description:
          'The button keeps the focus while the next attempt runs, says that it is busy, and ignores more presses. When the content comes, the button is gone: move the focus to the content. DataTable does that itself.',
      },
    ],
  },
  props: [
    {
      name: 'title',
      type: 'string',
      required: true,
      description: 'What did not work: `Locations could not be loaded`.',
    },
    {
      name: 'description',
      type: 'string | undefined',
      description: 'What the reader can do about it.',
    },
    {
      name: 'retry',
      type: '{ label: string; onRetry: () => void; isPending?: boolean }',
      description:
        'The button to try again; `isPending` while the next attempt runs. Left out when trying again cannot help, for example without the permission.',
    },
  ],
};
