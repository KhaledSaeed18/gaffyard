'use client';

import type { ColorMode } from '@gaffyard/contracts/tenant';
import { createContext, type ReactNode, use, useLayoutEffect, useState } from 'react';
import { readColorMode } from './color-mode';
import { storeColorMode } from './color-mode-cookie';

interface ColorModeState {
  readonly mode: ColorMode;
  readonly setMode: (mode: ColorMode) => void;
}

const ColorModeContext = createContext<ColorModeState | null>(null);

export function useColorMode(): ColorModeState {
  const state = use(ColorModeContext);
  if (!state) {
    throw new Error('useColorMode needs a ColorModeProvider above it');
  }
  return state;
}

/** `defaultMode` is the tenant's, for a visitor who has not chosen. */
export function ColorModeProvider({
  defaultMode,
  children,
}: {
  defaultMode: ColorMode;
  children: ReactNode;
}) {
  // Static HTML cannot know the mode. With "system", Astryx's `Theme` renders no attribute of its own
  // and follows `<html>`, which the script in `<head>` has prepared.
  const [mode, setMode] = useState<ColorMode>('system');
  // On mount, `Theme` removes the attributes of `<html>` for that "system". Its effect runs before
  // this one, and a layout effect re-renders before the browser paints; `useEffect` would flash.
  useLayoutEffect(() => setMode(readColorMode(document.cookie) ?? defaultMode), [defaultMode]);
  return (
    <ColorModeContext
      value={{
        mode,
        setMode: (next) => {
          setMode(next);
          storeColorMode(next);
        },
      }}
    >
      {children}
    </ColorModeContext>
  );
}
