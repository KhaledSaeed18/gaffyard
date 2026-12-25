/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: 'component',
  name: 'PageHeader',
  displayName: 'Page Header',
  import: '@gaffyard/ui/PageHeader',
  category: 'Layout',
  keywords: ['page title', 'title bar'],
  usage: {
    description:
      'Title, description and actions of a page. Use one on each page, in LayoutHeader or on top of LayoutContent. Breadcrumbs belong to the shell.',
    accessibility: [
      {
        name: 'Heading',
        category: 'Semantics',
        description:
          'The title is the level 1 heading, so a page has no other one. The actions follow it in the reading order and in the tab order.',
      },
    ],
  },
  props: [
    {
      name: 'title',
      type: 'string',
      required: true,
      description: 'The only level 1 heading of the page.',
    },
    { name: 'description', type: 'string', description: 'One sentence about the page.' },
    {
      name: 'actions',
      type: 'ReactNode',
      description:
        'Buttons for the page as a whole, the main one last. They go below the title when they do not fit beside it.',
    },
  ],
};
