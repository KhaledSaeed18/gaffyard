import type { ColorMode } from '@gaffyard/contracts/tenant';

export const colorModeCookie = 'gy-mode';
const colorModes = ['light', 'dark', 'system'] as const satisfies readonly ColorMode[];
const storedMode = new RegExp(`(?:^|; )${colorModeCookie}=(${colorModes.join('|')})(?:;|$)`);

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

/**
 * Runs in `<head>`, before the first paint, and gives `<html>` the attributes of the stored mode. The
 * static HTML has those of the tenant's default mode, so without a choice there is nothing to do.
 * The text is the same on every page, so one hash covers it in a Content-Security-Policy.
 */
export const colorModeScript = `(function(){try{var m=${storedMode}.exec(document.cookie);if(m)${JSON.stringify(modeAttributes)}.forEach(function(a){var r=document.documentElement;if(m[1]==="system")r.removeAttribute(a);else r.setAttribute(a,m[1])})}catch(e){}})()`;
