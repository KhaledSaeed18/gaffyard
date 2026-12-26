import type { ColorMode } from '@gaffyard/contracts/tenant';
import { colorModeCookie, readColorMode } from './color-mode';

const oneYearInSeconds = 31_536_000;

/**
 * Stores the choice for the script in `<head>`, which reads it before the first paint. The lint
 * exception for `document.cookie` is for this file only, for reading too: the Cookie Store API that
 * Biome suggests is asynchronous, so a reload right after a choice could miss it, and it needs a secure
 * context.
 *
 * Where cookies are not available, as in a sandboxed frame, `document.cookie` throws. The choice then
 * lasts until the page is left.
 */
export function storeColorMode(mode: ColorMode): void {
  try {
    document.cookie = `${colorModeCookie}=${mode}; path=/; max-age=${oneYearInSeconds}; samesite=lax`;
  } catch {
    // Nothing to do: the page already shows the mode.
  }
}

/** The mode the visitor chose before, if there is one that can be read. */
export function storedColorMode(): ColorMode | undefined {
  try {
    return readColorMode(document.cookie);
  } catch {
    return undefined;
  }
}
