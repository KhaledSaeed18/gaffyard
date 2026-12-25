import { z } from 'zod';

/** Stable and machine-readable. The UI branches on codes, never on message text (rule D8). */
const errorCodeSchema = z.string().regex(/^[a-z][a-z0-9_]*$/);

const fieldErrorSchema = z.object({ code: errorCodeSchema, message: z.string() });

/**
 * RFC 9457 problem details, with two extension members: a stable `code`, and `fieldErrors` keyed by
 * the dotted path of the request field. Unknown members are dropped, as the RFC asks of clients.
 */
export const problemSchema = z.object({
  type: z.string().default('about:blank'),
  title: z.string(),
  status: z.int().min(400).max(599),
  detail: z.string().optional(),
  instance: z.string().optional(),
  code: errorCodeSchema,
  fieldErrors: z.record(z.string(), z.array(fieldErrorSchema).min(1)).optional(),
});

export type Problem = z.infer<typeof problemSchema>;
