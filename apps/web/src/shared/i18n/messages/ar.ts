import type { Catalogue } from './catalogue';

export const ar = {
  site: {
    description: 'معدات السينما والصوت والصورة من {tenant}.',
  },
  home: {
    title: 'تأجير معدات السينما والصوت والصورة | {tenant}',
    tagline: 'معدات السينما والصوت والصورة للإيجار.',
    exampleRate: 'مثال على الأجرة اليومية',
    exampleRental:
      'استئجار لمدة {days, plural, zero {# يوم} one {يوم واحد} two {يومين} few {# أيام} many {# يومًا} other {# يوم}} ابتداءً من {start, date, long} يكلّف <rate></rate> عن كل يوم.',
    sourceCode: 'الشيفرة المصدرية',
  },
  notFound: {
    title: 'الصفحة غير موجودة',
    description: 'تحقّق من العنوان، أو ابدأ من جديد من الصفحة الرئيسية.',
    home: 'الانتقال إلى الصفحة الرئيسية',
  },
  colorMode: {
    label: 'المظهر',
    light: 'فاتح',
    dark: 'داكن',
    system: 'حسب النظام',
  },
  language: {
    label: 'اللغة',
    en: 'English',
    ar: 'العربية',
  },
} as const satisfies Catalogue;
