import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Next.js keeps a page that was left, with everything that was typed into it. That is good for a draft.
 * It is wrong after the form was saved or given up: the next visit would start with the old text, and
 * with the old version of the record.
 *
 * Give the form this `key`, and call `finish` when it is done. The form is then a new one as soon as
 * the page is left. For the component above the form.
 */
export function useFormVisit(): { readonly key: number; readonly finish: () => void } {
  const [key, setKey] = useState(0);
  const isFinished = useRef(false);
  useLayoutEffect(
    () => () => {
      if (isFinished.current) {
        isFinished.current = false;
        setKey((visit) => visit + 1);
      }
    },
    [],
  );
  return {
    key,
    finish: () => {
      isFinished.current = true;
    },
  };
}
