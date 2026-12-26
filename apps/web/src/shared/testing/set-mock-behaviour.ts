import type { mockBehaviourSchema } from '@gaffyard/mock-api/behaviour';
import type { z } from 'zod';
import { behaviourKey } from '@/shared/api/mock/behaviour-key';

/** From the next request on. */
export function setMockBehaviour(behaviour: z.input<typeof mockBehaviourSchema>): void {
  sessionStorage.setItem(behaviourKey, JSON.stringify(behaviour));
}
