/**
 * The source catalogue, in ICU MessageFormat. Its literal types give every message its keys and
 * arguments, so this is a module and not JSON (DEC-39). A new message goes into every catalogue.
 */
export const en = {
  site: {
    description: 'Cinema and AV equipment from {tenant}.',
  },
  home: {
    title: 'Cinema and AV equipment rental',
    tagline: 'Cinema and AV equipment for rent.',
    exampleRate: 'Example day rate',
    exampleRental:
      'A rental of {days, plural, one {# day} other {# days}} from {start, date, long} costs <rate></rate> for each day.',
    sourceCode: 'Source code',
  },
  notFound: {
    title: 'Page not found',
    description: 'Check the address, or start again from the start page.',
    home: 'Go to the start page',
  },
  colorMode: {
    label: 'Color mode',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
  },
  language: {
    label: 'Language',
  },
  areas: {
    storefront: { name: 'Rental house' },
    account: {
      name: 'Your account',
      empty: 'Your quotes, orders and invoices will be here.',
    },
    ops: {
      name: 'Operations',
      empty: 'Orders, equipment and check-out will be here.',
    },
    admin: {
      name: 'Back office',
      empty: 'Billing, pricing and settings will be here.',
    },
  },
  navigation: {
    home: 'Home',
    account: 'Your account',
    overview: 'Overview',
    storefront: 'Public site',
    ops: 'Operations',
    admin: 'Back office',
  },
  shell: {
    elsewhere: 'Go to',
    signedOut: 'You are not signed in.',
    search: 'Search',
    noResults: 'Nothing found',
  },
  error: {
    title: 'Something went wrong',
    description: 'This page could not be shown. Try again, or go back to the start page.',
    retry: 'Try again',
    reference: 'Reference:',
    home: 'Go to the start page',
  },
} as const;
