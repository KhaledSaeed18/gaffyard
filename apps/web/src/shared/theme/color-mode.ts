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
 * What Astryx's root `Theme` sets on `<html>` for a mode; "system" is the absence of both. The second
 * attribute is private to Astryx, and the end-to-end tests compare it with what `Theme` sets.
 */
export const modeAttributes = ['data-theme', 'data-astryx-scheme'] as const;
