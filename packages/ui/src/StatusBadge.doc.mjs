/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: 'component',
  name: 'StatusBadge',
  displayName: 'Status Badge',
  import: '@gaffyard/ui/StatusBadge',
  category: 'Feedback & Status',
  keywords: ['record status', 'order status', 'state label'],
  usage: {
    description:
      'Shows the status of one record as a coloured dot with its text. Use it in table cells and in the details of a record. Use Banner for a message about a page, and Badge for a count.',
    accessibility: [
      {
        name: 'Text',
        category: 'Semantics',
        description:
          'The status is always in words. The dot is hidden from screen readers, because the text next to it says the same.',
      },
    ],
  },
  props: [
    {
      name: 'variant',
      type: "StatusDotProps['variant']",
      required: true,
      description: 'Meaning of the colour, as on StatusDot.',
    },
    { name: 'label', type: 'string', required: true, description: 'The status in words.' },
  ],
};
