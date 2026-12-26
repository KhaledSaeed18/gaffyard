import './zod-setup.ts';
import { z } from 'zod';

/** Stable and machine-readable. The UI branches on codes, never on message text (rule D8). */
const errorCodeSchema = z.string().regex(/^[a-z][a-z0-9_]*$/);

const fieldErrorSchema = z.object({ code: errorCodeSchema, message: z.string() });

/** The characters of RFC 3986, so an absolute URI, a relative reference or `about:blank`. */
const uriReferenceSchema = z
  .string()
  .regex(/^(?:[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=]|%[0-9A-Fa-f]{2})+$/);

/**
 * RFC 9457 problem details. Unknown members are dropped, as the RFC asks of clients. The extension
 * members are:
 * - `code`, stable for one kind of problem;
 * - `fieldErrors`, keyed by the dotted path of the request field;
 * - `correlationId`, which finds this one occurrence in the server's logs and error reports.
 */
export const problemSchema = z.object({
  type: uriReferenceSchema.default('about:blank'),
  title: z.string(),
  status: z.int().min(400).max(599),
  detail: z.string().optional(),
  instance: uriReferenceSchema.optional(),
  code: errorCodeSchema,
  fieldErrors: z.record(z.string(), z.array(fieldErrorSchema).min(1)).optional(),
  correlationId: z.string().min(1).optional(),
});

export type Problem = z.infer<typeof problemSchema>;
