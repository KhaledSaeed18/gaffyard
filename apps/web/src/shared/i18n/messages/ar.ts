import type { Catalogue } from './catalogue';

export const ar = {
  site: {
    description: 'معدات السينما والصوت والصورة من {tenant}.',
  },
  home: {
    title: 'تأجير معدات السينما والصوت والصورة',
    tagline: 'معدات السينما والصوت والصورة للإيجار.',
    exampleRate: 'مثال على سعر الإيجار اليومي',
    exampleRental:
      'الاستئجار لمدة {days, plural, zero {# يوم} one {يوم واحد} two {يومين} few {# أيام} many {# يومًا} other {# يوم}} ابتداءً من {start, date, long} يكلّف <rate></rate> عن كل يوم.',
    sourceCode: 'الشيفرة المصدرية',
  },
  notFound: {
    title: 'الصفحة غير موجودة',
    description: 'تحقّق من العنوان، أو ابدأ من جديد من صفحة البداية.',
    home: 'الانتقال إلى صفحة البداية',
  },
  colorMode: {
    label: 'المظهر',
    light: 'فاتح',
    dark: 'داكن',
    system: 'حسب النظام',
  },
  language: {
    label: 'اللغة',
  },
  areas: {
    storefront: { name: 'شركة التأجير' },
    account: {
      name: 'حسابك',
      empty: 'ستجد هنا عروض الأسعار والطلبات والفواتير الخاصة بك.',
    },
    ops: {
      name: 'العمليات',
      empty: 'ستجد هنا الطلبات والمعدات وتسليمها.',
    },
    admin: {
      name: 'الإدارة',
      empty: 'ستجد هنا الفواتير والأسعار والإعدادات.',
    },
  },
  navigation: {
    home: 'الرئيسية',
    account: 'حسابك',
    overview: 'نظرة عامة',
    storefront: 'الموقع العام',
    ops: 'العمليات',
    admin: 'الإدارة',
  },
  shell: {
    elsewhere: 'الانتقال إلى',
    signedOut: 'لم تسجّل الدخول.',
    search: 'بحث',
    noResults: 'لا توجد نتائج',
  },
  error: {
    title: 'حدث خطأ ما',
    description: 'تعذّر عرض هذه الصفحة. حاول مرة أخرى، أو ارجع إلى صفحة البداية.',
    retry: 'إعادة المحاولة',
    reference: 'الرقم المرجعي:',
    home: 'الانتقال إلى صفحة البداية',
  },
} as const satisfies Catalogue;
