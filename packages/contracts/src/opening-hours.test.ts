import { describe, expect, it } from 'vitest';
import { fieldErrorsOf } from './field-error.ts';
import { type OpeningHours, openingHoursSchema } from './opening-hours.ts';

const day = { opens: '08:00', closes: '18:30' };
const week: OpeningHours = {
  monday: day,
  tuesday: day,
  wednesday: day,
  thursday: day,
  friday: { opens: '08:00', closes: '12:00' },
  saturday: null,
  sunday: null,
};

describe('openingHoursSchema', () => {
  it('accepts a week with closed days', () => {
    expect(openingHoursSchema.parse(week)).toEqual(week);
  });

  it('needs every day, so that a closed one is a choice', () => {
    const { sunday: _sunday, ...sixDays } = week;
    expect(openingHoursSchema.safeParse(sixDays).success).toBe(false);
  });

  it.each(['8:00', '24:00', '08:60', '08:00:00', '٠٨:٠٠', ''])('rejects the time %j', (opens) => {
    const result = openingHoursSchema.safeParse({ ...week, monday: { ...day, opens } });
    expect(result.error && fieldErrorsOf(result.error)).toMatchObject({
      'monday.opens': [{ code: 'invalid_time' }],
    });
  });

  it.each(['08:00', '07:59'])('rejects a day from 08:00 to %s', (closes) => {
    const result = openingHoursSchema.safeParse({ ...week, monday: { ...day, closes } });
    expect(result.error && fieldErrorsOf(result.error)).toMatchObject({
      'monday.closes': [{ code: 'closes_before_opens' }],
    });
  });
});
