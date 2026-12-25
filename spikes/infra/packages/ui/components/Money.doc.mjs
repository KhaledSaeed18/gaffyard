/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: 'component',
  name: 'Money',
  displayName: 'Money',
  import: '@spike/ui/components/Money',
  keywords: ['money', 'currency', 'price', 'amount'],
  usage: {
    description:
      'Shows one monetary amount, given in minor units, formatted for its currency and locale with tabular numbers.',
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
      default: "'en'",
      description: 'BCP 47 locale used to format the amount.',
    },
    {
      name: 'type',
      type: "NonNullable<TextProps['type']>",
      default: "'body'",
      description: 'Text type of the amount, as on Text.',
    },
  ],
};
