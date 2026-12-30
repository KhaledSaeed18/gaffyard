import { describe, expect, test } from 'vitest';
import { contrast, type Rgb } from './contrast.ts';

const white: Rgb = [255, 255, 255];
const black: Rgb = [0, 0, 0];

describe('contrast', () => {
  test.each<{ name: string; first: Rgb; second: Rgb; ratio: number }>([
    { name: 'black on white', first: black, second: white, ratio: 21 },
    { name: 'the same colour twice', first: [132, 132, 132], second: [132, 132, 132], ratio: 1 },
    // The greys just on each side of 4.5:1, known from the guides to WCAG.
    { name: '#767676 on white', first: [118, 118, 118], second: white, ratio: 4.54 },
    { name: '#777777 on white', first: [119, 119, 119], second: white, ratio: 4.48 },
    // One channel at a time, so that no two weights can be exchanged.
    { name: 'red on white', first: [255, 0, 0], second: white, ratio: 4 },
    { name: 'green on white', first: [0, 255, 0], second: white, ratio: 1.37 },
    { name: 'blue on white', first: [0, 0, 255], second: white, ratio: 8.59 },
    // Dark enough for the straight part of the curve.
    { name: '#0a0a0a on black', first: [10, 10, 10], second: black, ratio: 1.06 },
  ])('$name is $ratio, in either order', ({ first, second, ratio }) => {
    expect(contrast(first, second)).toBeCloseTo(ratio, 2);
    expect(contrast(second, first)).toBe(contrast(first, second));
  });
});
