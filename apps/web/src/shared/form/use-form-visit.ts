import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { onSamePageAgain, useVisitorPlace } from '@/shared/lib/visitor-place';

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
 * page again. For the component above the form.
 */
export function useFormVisit(): FormVisit {
  const [key, setKey] = useState(0);
  const isFinished = useRef(false);
  const placeOf = useVisitorPlace();
  const renewFinished = useCallback(() => {
    if (isFinished.current) {
      isFinished.current = false;
      setKey((visit) => visit + 1);
    }
  }, []);
  useLayoutEffect(() => renewFinished, [renewFinished]);
  useEffect(() => onSamePageAgain(renewFinished), [renewFinished]);
  return {
    key,
    finish: (goOn) => {
      const place = placeOf();
      isFinished.current = true;
      if (place === 'here') {
        goOn();
      } else if (place === 'gone') {
        renewFinished();
      }
    },
  };
}
