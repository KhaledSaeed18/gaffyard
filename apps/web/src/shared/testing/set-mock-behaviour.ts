import type { mockBehaviourSchema } from '@gaffyard/mock-api/behaviour';
import type { z } from 'zod';

/** From the next request on. The key is that of `mock-worker.ts`. */
export function setMockBehaviour(behaviour: z.input<typeof mockBehaviourSchema>): void {
  sessionStorage.setItem('gy-mock-behaviour', JSON.stringify(behaviour));
}
