'use client';

import { type SetValues, type UseQueryStatesKeysMap, useQueryStates, type Values } from 'nuqs';
import { type ReactNode, Suspense, useLayoutEffect, useState } from 'react';

interface UrlState<Params extends UseQueryStatesKeysMap> {
  readonly values: Values<Params>;
  readonly setValues: SetValues<Params>;
  /** False in the HTML of the server, and until React has read the address. */
  readonly isKnown: boolean;
}

/**
 * The state of a list in the address, and `defaults` until it is known. Render `reader` anywhere in the
 * page.
 *
 * The server does not know the address, so what reads it is inside `Suspense`, and nothing else is. React
 * does not start from the HTML of what is in there: it draws all of it once more, in one piece, and on
 * a slow phone nothing answers meanwhile (DEC-56).
 */
export function useUrlState<Params extends UseQueryStatesKeysMap>(
  params: Params,
  defaults: Values<Params>,
): UrlState<Params> & { readonly reader: ReactNode } {
  const [state, setState] = useState<UrlState<Params>>({
    values: defaults,
    setValues: async () => new URLSearchParams(),
    isKnown: false,
  });
  return {
    ...state,
    reader: (
      <Suspense>
        <UrlReader params={params} onChange={setState} />
      </Suspense>
    ),
  };
}

function UrlReader<Params extends UseQueryStatesKeysMap>({
  params,
  onChange,
}: {
  readonly params: Params;
  readonly onChange: (state: UrlState<Params>) => void;
}) {
  const [values, setValues] = useQueryStates(params, { history: 'push' });
  // Before the browser paints, so that a letter is in a field as soon as it is typed.
  useLayoutEffect(() => {
    onChange({ values, setValues, isKnown: true });
  }, [values, setValues, onChange]);
  return null;
}
