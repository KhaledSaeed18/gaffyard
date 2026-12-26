import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Waits for the animations to end. A message of Astryx fades in, and halfway its text has too little
 * contrast. An animation that never ends, such as that of a skeleton, is not waited for.
 */
async function animationsEnd(element: Element): Promise<void> {
  const ending = element
    .getAnimations({ subtree: true })
    .filter(
      (animation) => animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY,
    );
  // One that is cancelled rejects, because its element is gone.
  await Promise.allSettled(ending.map(({ finished }) => finished));
}

/** Fails with one line per violated axe rule. */
export async function expectAccessible(element: Element): Promise<void> {
  await animationsEnd(element);
  const { violations } = await axe.run(element);
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`),
  ).toEqual([]);
}
