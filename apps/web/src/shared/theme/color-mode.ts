import type { ColorMode } from '@gaffyard/contracts/tenant';

export const colorModeCookie = 'gy-mode';
const colorModes = ['light', 'dark', 'system'] as const satisfies readonly ColorMode[];
/** Finds the stored mode in the text of `document.cookie`. */
export const storedMode = new RegExp(`(?:^|; )${colorModeCookie}=(${colorModes.join('|')})(?:;|$)`);

export function toColorMode(value: string | undefined): ColorMode | undefined {
  return colorModes.find((mode) => mode === value);
}

/** The mode the visitor chose, from the text of `document.cookie`. */
export function readColorMode(cookies: string): ColorMode | undefined {
  return toColorMode(storedMode.exec(cookies)?.[1]);
}

/**
 * The attributes of `<html>` for a mode; "system" is the absence of both. The first is ours: the root
 * layout has a `color-scheme` for it, which Astryx's `Theme` follows. The second is private to Astryx.
 * `Theme` sets it too, but only after it has started, and the end-to-end tests compare the two.
 */
export const modeAttributes = ['data-gy-mode', 'data-astryx-scheme'] as const;
