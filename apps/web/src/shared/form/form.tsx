'use client';

import * as stylex from '@stylexjs/stylex';
import type { ReactNode, Ref } from 'react';
import { useHydrated } from '@/shared/lib/use-hydrated';

const styles = stylex.create({
  // Only for its `disabled`. The fields are laid out as if it was not there.
  fields: { display: 'contents' },
});

interface FormProps {
  readonly ref?: Ref<HTMLFormElement>;
  /** Runs for each letter in any of the fields. */
  readonly onInput?: () => void;
  readonly onSubmit: () => void;
  readonly children: ReactNode;
}

/**
 * The only `<form>` of the app (DEC-46). The server sends it before React has started, and until then
 * nobody can type into it or send it: React would throw the text away, and the browser would send it by
 * itself. `method` is for a case that nobody thought of. Without it the browser writes every field into
 * the address, and so into the history and the logs of the server.
 */
export function Form({ ref, onInput, onSubmit, children }: FormProps) {
  const isHydrated = useHydrated();
  return (
    <form
      ref={ref}
      method="post"
      noValidate
      aria-busy={!isHydrated}
      onInput={onInput}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <fieldset disabled={!isHydrated} {...stylex.props(styles.fields)}>
        {children}
      </fieldset>
    </form>
  );
}
