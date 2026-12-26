import './zod-setup.ts';
import { z } from 'zod';

/**
 * An instant on the wire (rule T8): ISO 8601, UTC, always with milliseconds, which is exactly what
 * `Date.prototype.toISOString` writes. The fixed width makes string order equal to time order.
 */
export const utcTimestampSchema = z.iso.datetime({ precision: 3 }).brand<'UtcTimestamp'>();

export type UtcTimestamp = z.infer<typeof utcTimestampSchema>;
