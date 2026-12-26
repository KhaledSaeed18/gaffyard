import { expect, it } from 'vitest';
import { isPageKnown, parseAsTrail, trailTo } from './trail';

it('keeps the way back to the first page', () => {
  expect(trailTo('b', ['a'])).toEqual(['a', 'b']);
  expect(isPageKnown(['a', 'b'])).toBe(true);
});

it('forgets the oldest page when it gets too long', () => {
  let trail: string[] = [];
  for (let page = 1; page <= 200; page += 1) {
    trail = trailTo(`page${page}`, trail);
  }
  expect(trail).toHaveLength(10);
  expect(isPageKnown(trail)).toBe(false);
  expect(trail.at(0)).toBe('page191');
  expect(trail.at(-1)).toBe('page200');
});

it.each([
  [',', []],
  [',,,', []],
  ['a,,b,', ['a', 'b']],
])('leaves out what is no cursor: %s', (text, trail) => {
  expect(parseAsTrail.parse(text)).toEqual(trail);
});
