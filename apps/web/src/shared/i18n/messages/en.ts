/**
 * The source catalogue, in ICU MessageFormat. Its literal types give every message its keys and
 * arguments, so this is a module and not JSON (DEC-39). A new message goes into every catalogue.
 */
export const en = {
  site: {
    description: 'Cinema and AV equipment from {tenant}.',
  },
  home: {
    title: 'Cinema and AV equipment rental | {tenant}',
    tagline: 'Cinema and AV equipment for rent.',
    exampleRate: 'Example day rate',
    exampleRental:
      'A rental of {days, plural, one {# day} other {# days}} from {start, date, long} costs <rate></rate> for each day.',
    sourceCode: 'Source code',
  },
  notFound: {
    title: 'Page not found',
    description: 'Check the address, or start again from the home page.',
    home: 'Go to the home page',
  },
  colorMode: {
    label: 'Color mode',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
  },
  language: {
    label: 'Language',
    en: 'English',
    ar: 'العربية',
  },
} as const;
