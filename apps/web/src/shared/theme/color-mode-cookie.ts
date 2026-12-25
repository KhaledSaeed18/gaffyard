import type { ColorMode } from '@gaffyard/contracts/tenant';
import { colorModeCookie } from './color-mode';

const oneYearInSeconds = 31_536_000;

/**
 * Stores the choice for the script in `<head>`, which reads it before the first paint. The lint
 * exception for `document.cookie` is for this file only: the Cookie Store API that Biome suggests is
 * asynchronous, so a reload right after a choice could miss it, and it needs a secure context.
 */
export function storeColorMode(mode: ColorMode): void {
  document.cookie = `${colorModeCookie}=${mode}; path=/; max-age=${oneYearInSeconds}; samesite=lax`;
}
