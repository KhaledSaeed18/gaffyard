import '@gaffyard/contracts/zod-setup';
import { type ApiProblemCode, isApiProblemCode } from '@gaffyard/contracts/error-code';
import { z } from 'zod';

const problemCodeSchema = z.custom<ApiProblemCode>(isApiProblemCode);

/**
 * What a test or a developer can make the mock API do, so that loading, error and conflict states are
 * seen on purpose. A host decides whether it can be set and how.
 */
export const mockBehaviourSchema = z
  .object({
    /** Before every answer. */
    latencyMs: z.int().min(0).max(60_000).default(0),
    /** No answer at all, as without a network. */
    isOffline: z.boolean().default(false),
    /** The problem that an endpoint answers with, by the name of the endpoint. Nothing is changed then. */
    failures: z.record(z.string(), problemCodeSchema).default({}),
  })
  .readonly();

export type MockBehaviour = z.infer<typeof mockBehaviourSchema>;

export const normalBehaviour: MockBehaviour = mockBehaviourSchema.parse({});
