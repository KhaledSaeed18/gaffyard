/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: 'component',
  name: 'LoadingState',
  displayName: 'Loading State',
  import: '@gaffyard/ui/LoadingState',
  category: 'Feedback & Status',
  keywords: ['loading placeholder', 'content loading'],
  usage: {
    description:
      'Stands in for a region while its first content loads. Use it for details and forms. DataTable has a loading state of its own.',
    accessibility: [
      {
        name: 'Announcement',
        category: 'Semantics',
        description:
          'The label is announced once, politely, and stays in the page for a reader who gets there later. The skeletons are hidden from screen readers.',
      },
    ],
  },
  props: [
    {
      name: 'label',
      type: 'string',
      required: true,
      description: 'What is loading, for screen readers: `Loading locations`.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'Skeletons in the shape of the content, so that nothing moves when it arrives. Three lines of text when left out.',
    },
  ],
};
