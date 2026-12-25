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
      description:
        "`{ amount, currency }` from @gaffyard/contracts/money: an integer count of minor units and an ISO 4217 code. `{ amount: 48500, currency: 'USD' }` is $485.00, `{ amount: 1200, currency: 'JPY' }` is ¥1,200.",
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
