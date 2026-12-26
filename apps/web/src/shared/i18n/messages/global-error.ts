import type { Locale } from '@gaffyard/contracts/locale';

interface GlobalErrorTexts {
  readonly title: string;
  readonly description: string;
  readonly retry: string;
  readonly reference: string;
}

/**
 * The texts of `app/global-error.tsx`, in every language. That page replaces the root layout, so no
 * server is there to choose the language or to hand them over. It is the one file of this folder that a
 * browser gets (DEC-55), so nothing else belongs in it.
 */
export const globalErrorTexts: Readonly<Record<Locale, GlobalErrorTexts>> = {
  en: {
    title: 'Something went wrong',
    description: 'The site could not be shown. Try again in a moment.',
    retry: 'Try again',
    reference: 'Reference:',
  },
  ar: {
    title: 'حدث خطأ ما',
    description: 'تعذّر عرض الموقع. حاول مرة أخرى بعد قليل.',
    retry: 'إعادة المحاولة',
    reference: 'الرقم المرجعي:',
  },
};
