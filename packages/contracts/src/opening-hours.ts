import './zod-setup.ts';
import { z } from 'zod';
import { rejectWith } from './field-error.ts';

/** In the order of ISO 8601, which is also the order on every page (DEC-46). */
export const weekdaySchema = z.enum([
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]);

export type Weekday = z.infer<typeof weekdaySchema>;

const timeOfDay = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;

/** A time of day such as `08:30`, in the time zone of the tenant. String order is time order. */
const timeOfDaySchema = z
  .string()
  // Without `abort`, a day whose time cannot be read would also close before it opens.
  .refine((text) => timeOfDay.test(text), { ...rejectWith('invalid_time'), abort: true });

const dayHoursSchema = z
  .object({ opens: timeOfDaySchema, closes: timeOfDaySchema })
  .refine(({ opens, closes }) => opens < closes, {
    path: ['closes'],
    ...rejectWith('closes_before_opens'),
  })
  .readonly();

export type DayHours = z.infer<typeof dayHoursSchema>;

/** The hours of a normal week. A day without hours is closed. No day has a break or ends after midnight. */
export const openingHoursSchema = z.record(weekdaySchema, dayHoursSchema.nullable()).readonly();

export type OpeningHours = z.infer<typeof openingHoursSchema>;

/** The same in an answer: the shape without the rules of the input (DEC-44). */
export const openingHoursAnswerSchema = z
  .record(weekdaySchema, z.object({ opens: z.string(), closes: z.string() }).readonly().nullable())
  .readonly();
