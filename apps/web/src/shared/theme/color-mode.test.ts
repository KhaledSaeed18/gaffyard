import { colorModeSchema } from '@gaffyard/contracts/tenant';
import { describe, expect, it } from 'vitest';
import { readColorMode, toColorMode } from './color-mode';

describe('readColorMode', () => {
  it.each(colorModeSchema.options)('reads %s', (mode) => {
    expect(readColorMode(`gy-mode=${mode}`)).toBe(mode);
    expect(readColorMode(`a=1; gy-mode=${mode}; b=2`)).toBe(mode);
    expect(toColorMode(mode)).toBe(mode);
  });

  it.each([
    '',
    'a=1',
    'gy-mode=',
    'gy-mode=dim',
    'gy-mode=darker',
    'x-gy-mode=dark',
    'agy-mode=dark',
  ])('finds no mode in %j', (cookies) => {
    expect(readColorMode(cookies)).toBeUndefined();
  });
});
