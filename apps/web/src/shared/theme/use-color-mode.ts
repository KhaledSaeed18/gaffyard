import type { ColorMode } from '@gaffyard/contracts/tenant';
import { useSyncExternalStore } from 'react';
import { modeAttributes, readColorMode, toColorMode } from './color-mode';
import { storeColorMode } from './color-mode-cookie';

/*
 * `<html>` holds the mode, and nothing else does. A context would have to be above the pages, and React
 * throws away the HTML of the server where a context changes before the scripts below it have arrived
 * (DEC-20).
 */
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function shownMode(): ColorMode {
  return toColorMode(document.documentElement.getAttribute(modeAttributes[0]) ?? '') ?? 'system';
}

function showMode(mode: ColorMode) {
  for (const attribute of modeAttributes) {
    if (mode === 'system') {
      document.documentElement.removeAttribute(attribute);
    } else {
      document.documentElement.setAttribute(attribute, mode);
    }
  }
}

/** What the visitor chose since the page was loaded, for a browser that keeps no cookies. */
let chosen: ColorMode | undefined;

/**
 * Puts the attributes back before the next paint. `Theme` takes its own off `<html>` when it starts, and
 * after a change of the language `<html>` has those of the tenant's default mode again.
 */
export function restoreMode() {
  showMode(chosen ?? readColorMode(document.cookie) ?? shownMode());
}

/** The mode for all of the site, which is remembered. */
export function setColorMode(mode: ColorMode) {
  chosen = mode;
  showMode(mode);
  storeColorMode(mode);
  for (const listener of listeners) {
    listener();
  }
}

/** Static HTML cannot know the mode, so this is "system" until React has started. */
export function useColorMode(): ColorMode {
  return useSyncExternalStore(subscribe, shownMode, () => 'system');
}
