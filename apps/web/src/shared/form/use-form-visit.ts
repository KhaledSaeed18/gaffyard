import { useEffect, useState } from 'react';
import { focusTitle } from '@/shared/lib/title-focus';
import { useGoOn } from '@/shared/lib/visitor-place';

interface FormVisit {
  readonly key: number;
  /** `goOn` opens the next page. It runs only when the visitor has not asked for another one. */
  readonly finish: (goOn: () => void) => void;
}

/**
 * Next.js keeps a page that was left, with everything that was typed into it. That is good for a draft.
 * It is wrong after the form was saved or given up: the next visit would start with the old text, and
 * with the old version of the record.
 *
 * Give the form this `key`, and call `finish` when it is done. The form is then a new one as soon as
 * the page is left, or at once when the visitor has left before the answer came, or asks for the same
 * page again. It is a new one as well when no other page comes (`useGoOn`). For the component above the
 * form.
 */
export function useFormVisit(): FormVisit {
  const [key, setKey] = useState(0);
  const finish = useGoOn(() => setKey((visit) => visit + 1));
  useEffect(() => {
    // The button that had the focus went away with the old form.
    if (key > 0 && document.activeElement === document.body) {
      focusTitle();
    }
  }, [key]);
  return { key, finish };
}
