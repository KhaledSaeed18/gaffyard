/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: 'component',
  name: 'Money',
  displayName: 'Money',
  import: '@gaffyard/ui/Money',
  keywords: ['money', 'currency', 'price', 'amount'],
  usage: {
    description:
      'Shows one monetary amount, given in minor units, formatted for its currency and a locale with tabular numbers.',
  },
  props: [
    {
      name: 'value',
      type: 'MoneyValue',
      required: true,
      description: 'Amount in minor units with its ISO 4217 currency.',
    },
    {
      name: 'locale',
      type: 'string',
      required: true,
      description: 'BCP 47 locale the amount is formatted for.',
    },
    {
      name: 'type',
      type: "NonNullable<TextProps['type']>",
      default: "'body'",
      description: 'Semantic text type, as on Text.',
    },
  ],
};
