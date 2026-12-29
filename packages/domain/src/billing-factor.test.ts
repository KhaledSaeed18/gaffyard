import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  BillingError,
  type BillingRules,
  billingErrorCode,
  billingFactor,
  chargeableDays,
  type DayRules,
  dayRule,
  type FactorTable,
  oneDayRate,
} from './billing-factor.ts';
import { instantOf, minuteOf } from './zoned-time.ts';

const losAngeles = 'America/Los_Angeles';
const dubai = 'Asia/Dubai';
const tenAm = 10 * 60;

const threeDayWeek: FactorTable = [100, 200, 300, 300, 300, 300, 300];
const fourDayWeek: FactorTable = [100, 200, 300, 400, 400, 400, 400];
const weekend = { fromMinute: 15 * 60, factor: 100 };

const calendarHouse = {
  dayRule: dayRule.calendarDays,
  cutOffMinute: tenAm,
  factors: threeDayWeek,
  weekend,
};
const periodHouse = { dayRule: dayRule.periodsOf24Hours, factors: fourDayWeek };
const northlight = { rules: calendarHouse, zone: losAngeles };
const sahra = { rules: periodHouse, zone: dubai };

/** `2027-01-12 09:00` in the zone, as an instant. */
function at(local: string, timeZone: string): number {
  return instantOf({ day: local.slice(0, 10), minuteOfDay: minuteOf(local.slice(11)) }, timeZone);
}

interface House {
  readonly rules: BillingRules;
  readonly zone: string;
}

function factorAt({ rules, zone }: House, pickup: string, giveBack: string) {
  return billingFactor({ start: at(pickup, zone), end: at(giveBack, zone) }, rules, zone);
}

/** 01:20 on 7 November 2027 in Los Angeles, when the clock shows it for the second time. */
const secondTwentyPastOne = at('2027-11-07 01:20', losAngeles) + 3_600_000;

type Row = [
  name: string,
  house: House,
  pickup: string,
  giveBack: string,
  days: number,
  factor: number,
];

/** Rows in which the weekend rule makes the price. */
const weekendRows = [
  'A weekend',
  'A weekend, back on Saturday',
  'A weekend and one weekday',
  'A weekend from Saturday, and one weekday',
  'A weekend and a week',
  'A weekend that costs 1.5 days',
];

describe('days and billing factor (the worked examples of doc 02, section 5)', () => {
  const fallsForTheWeek: FactorTable = [100, 200, 300, 400, 500, 600, 300];
  const rows: Row[] = [
    ['One day', northlight, '2027-01-12 09:00', '2027-01-13 10:00', 1, 100],
    ['One day, back a minute too late', northlight, '2027-01-12 09:00', '2027-01-13 10:01', 2, 200],
    [
      'Two days, picked up in the afternoon',
      northlight,
      '2027-01-11 16:00',
      '2027-01-13 10:00',
      2,
      200,
    ],
    [
      'Picked up and back on one morning',
      northlight,
      '2027-01-14 08:00',
      '2027-01-14 09:30',
      1,
      100,
    ],
    ['Back at midnight', northlight, '2027-01-14 09:00', '2027-01-16 00:00', 2, 200],
    ['Four hours', sahra, '2027-01-14 10:00', '2027-01-14 14:00', 1, 100],
    ['A week in a three-day week', northlight, '2027-01-25 09:00', '2027-02-01 10:00', 7, 300],
    ['A week in a four-day week', sahra, '2027-01-25 10:00', '2027-02-01 10:00', 7, 400],
    ['A week and a minute', sahra, '2027-01-25 10:00', '2027-02-01 10:01', 8, 500],
    ['Six days', northlight, '2027-01-25 09:00', '2027-01-30 12:00', 6, 300],
    [
      'Six days in a table that asks 6 for them',
      { ...northlight, rules: { ...calendarHouse, factors: fallsForTheWeek } },
      '2027-01-25 09:00',
      '2027-01-30 12:00',
      6,
      300,
    ],
    ['Eight days', northlight, '2027-01-25 09:00', '2027-02-02 10:00', 8, 400],
    ['Two weeks and three days', sahra, '2027-01-11 10:00', '2027-01-28 10:00', 17, 1100],
    ['A month', northlight, '2027-02-01 09:00', '2027-03-03 10:00', 30, 1400],
    ['Six weeks and two days', northlight, '2027-01-04 09:00', '2027-02-17 10:00', 44, 2000],
    ['A weekend', northlight, '2027-01-22 16:00', '2027-01-25 10:00', 3, 100],
    ['A weekend, back on Saturday', northlight, '2027-01-22 16:00', '2027-01-23 12:00', 2, 100],
    [
      'A weekend, picked up on Friday morning',
      northlight,
      '2027-01-22 09:00',
      '2027-01-25 10:00',
      3,
      300,
    ],
    [
      'A weekend from Saturday, and one weekday',
      northlight,
      '2027-01-23 10:00',
      '2027-01-26 10:00',
      3,
      200,
    ],
    [
      'The same weekend without a weekend rule',
      sahra,
      '2027-01-22 16:00',
      '2027-01-25 10:00',
      3,
      300,
    ],
    ['A weekend and one weekday', northlight, '2027-01-22 16:00', '2027-01-26 10:00', 4, 200],
    ['A weekend and two weekdays', northlight, '2027-01-22 16:00', '2027-01-27 10:00', 5, 300],
    ['A weekend and a week', northlight, '2027-01-22 16:00', '2027-02-01 10:00', 10, 400],
    [
      'A weekend that costs 1.5 days',
      { ...northlight, rules: { ...calendarHouse, weekend: { ...weekend, factor: 150 } } },
      '2027-01-22 16:00',
      '2027-01-25 10:00',
      3,
      150,
    ],
    [
      'The week in which the clocks go back',
      northlight,
      '2027-11-01 10:00',
      '2027-11-08 10:00',
      7,
      300,
    ],
    [
      'The same week in periods of 24 hours',
      { zone: losAngeles, rules: { ...periodHouse, factors: threeDayWeek } },
      '2027-11-01 10:00',
      '2027-11-08 10:00',
      7,
      300,
    ],
  ];

  it.each(rows)('%s', (name, house, pickup, giveBack, days, factor) => {
    expect(factorAt(house, pickup, giveBack)).toEqual({
      chargeableDays: days,
      factor,
      isWeekendRate: weekendRows.includes(name),
    });
  });

  it('Back after a cut-off time that the clock shows twice', () => {
    const rules = { ...calendarHouse, cutOffMinute: 90 };
    const start = at('2027-11-05 09:00', losAngeles);
    const days = { chargeableDays: 3, factor: 300, isWeekendRate: false };
    expect(billingFactor({ start, end: secondTwentyPastOne }, rules, losAngeles)).toEqual(days);
    // The first 01:20 is before the first 01:30.
    const first = secondTwentyPastOne - 3_600_000;
    expect(chargeableDays({ start, end: first }, rules, losAngeles)).toBe(2);
  });
});

describe('the cut-off time', () => {
  it('is exact to the millisecond', () => {
    const start = at('2027-01-12 09:00', losAngeles);
    const end = at('2027-01-13 10:00', losAngeles);
    expect(chargeableDays({ start, end }, calendarHouse, losAngeles)).toBe(1);
    expect(chargeableDays({ start, end: end + 1 }, calendarHouse, losAngeles)).toBe(2);
  });

  it('is that of the zone', () => {
    // 09:00 to 10:00 on the next day in Los Angeles is 21:00 to 22:00 in Dubai.
    const period = {
      start: at('2027-01-12 09:00', losAngeles),
      end: at('2027-01-13 10:00', losAngeles),
    };
    expect(chargeableDays(period, calendarHouse, dubai)).toBe(2);
  });

  it('does not take away the day that ends at midnight, whatever it is', () => {
    const period = {
      start: at('2027-01-14 09:00', losAngeles),
      end: at('2027-01-16 00:00', losAngeles),
    };
    for (const cutOffMinute of [0, tenAm, 1439]) {
      const rules = { ...calendarHouse, cutOffMinute };
      expect(chargeableDays(period, rules, losAngeles)).toBe(2);
    }
  });

  it('counts the day of a return a minute after midnight if it is midnight itself', () => {
    const rules = { ...calendarHouse, cutOffMinute: 0 };
    const start = at('2027-01-14 09:00', losAngeles);
    const end = at('2027-01-15 00:01', losAngeles);
    expect(chargeableDays({ start, end }, rules, losAngeles)).toBe(2);
  });

  it('is the first of two when the clock shows it twice', () => {
    const rules = { ...calendarHouse, cutOffMinute: 90 };
    const start = at('2027-11-06 09:00', losAngeles);
    const end = at('2027-11-07 01:30', losAngeles);
    expect(chargeableDays({ start, end }, rules, losAngeles)).toBe(1);
    expect(chargeableDays({ start, end: end + 3_600_000 }, rules, losAngeles)).toBe(2);
  });
});

/** St John's went from Sunday 00:01 on 7 November 2010 back to Saturday 23:01, at 02:31 in UTC. */
describe('a date that is there twice, because the clock goes back over midnight', () => {
  const stJohns = 'America/St_Johns';
  const utc = (time: string) => Date.parse(`2010-11-${time}Z`);
  const houses: [name: string, rules: BillingRules][] = [
    ['periods of 24 hours', periodHouse],
    ['a cut-off at 10:00', calendarHouse],
    ['a cut-off at 00:00', { ...calendarHouse, cutOffMinute: 0 }],
    ['a cut-off at 23:30', { ...calendarHouse, cutOffMinute: 23 * 60 + 30 }],
  ];

  it.each(houses)(
    'is no free rental when the gear is back on the day before: %s',
    (_name, rules) => {
      // From Sunday 00:00 to Saturday 23:15.
      const period = { start: utc('07T02:30:00'), end: utc('07T02:45:00') };
      const one = { chargeableDays: 1, factor: 100 };
      expect(billingFactor(period, rules, stJohns)).toMatchObject(one);
    },
  );

  it('gives two periods for Saturday 00:00 to Sunday 00:00:30, and to Saturday 23:15 after it', () => {
    const start = utc('06T02:30:00');
    for (const end of [utc('07T02:30:30'), utc('07T02:45:00')]) {
      expect(chargeableDays({ start, end }, periodHouse, stJohns)).toBe(2);
    }
  });

  it.each(houses)('gives no fewer days for a later return: %s', (_name, rules) => {
    for (const start of [utc('06T02:30:00'), utc('07T02:30:15'), utc('07T02:45:00')]) {
      let before = 1;
      for (let end = start + 15_000; end < utc('09T06:00:00'); end += 450_000) {
        const days = chargeableDays({ start, end }, rules, stJohns);
        expect(days, new Date(end).toISOString()).toBeGreaterThanOrEqual(before);
        before = days;
      }
      expect(before).toBeGreaterThan(1);
    }
  });

  it('can make a later pickup one day more, because it is on the day before', () => {
    // Back on Sunday at 12:00.
    const end = utc('07T15:30:00');
    const onSunday = { start: utc('07T02:30:30'), end };
    const onSaturday = { start: utc('07T02:45:00'), end };
    expect(chargeableDays(onSunday, calendarHouse, stJohns)).toBe(1);
    expect(chargeableDays(onSaturday, calendarHouse, stJohns)).toBe(2);
  });
});

describe('a pickup time that the clock shows twice', () => {
  const first = at('2027-11-07 01:45', losAngeles);
  // A quarter of an hour later the clock is back at 01:00.
  const second = at('2027-11-07 01:00', losAngeles) + 3_600_000;
  const end = at('2027-11-08 01:15', losAngeles);

  it('can make a later pickup one period more, because the clock shows an earlier time', () => {
    expect(second - first).toBe(15 * 60_000);
    expect(chargeableDays({ start: first, end }, periodHouse, losAngeles)).toBe(1);
    expect(chargeableDays({ start: second, end }, periodHouse, losAngeles)).toBe(2);
  });

  it('changes nothing at a house that counts calendar days', () => {
    for (const start of [first, second]) {
      expect(chargeableDays({ start, end }, calendarHouse, losAngeles)).toBe(1);
    }
  });
});

describe('a pickup time that the clock skips', () => {
  const rules = { ...periodHouse, factors: threeDayWeek };
  const end = at('2027-03-14 03:15', losAngeles);

  it('makes the period end after the gap, so a later pickup can be one period more', () => {
    // 02:45 does not exist on that Sunday and becomes 03:45.
    const start = at('2027-03-13 02:45', losAngeles);
    expect(chargeableDays({ start, end }, rules, losAngeles)).toBe(1);
    const later = at('2027-03-13 03:00', losAngeles);
    expect(chargeableDays({ start: later, end }, rules, losAngeles)).toBe(2);
  });

  it('changes nothing at a house that counts calendar days', () => {
    for (const pickup of ['2027-03-13 02:45', '2027-03-13 03:00']) {
      const period = { start: at(pickup, losAngeles), end };
      expect(chargeableDays(period, calendarHouse, losAngeles)).toBe(1);
    }
  });
});

describe('the weekend rule', () => {
  const monday = '2027-01-25 10:00';

  it.each([
    ['Friday a minute too early', '2027-01-22 14:59', 300, false],
    ['Friday at the time from which it applies', '2027-01-22 15:00', 100, true],
    ['Saturday', '2027-01-23 09:00', 100, true],
    // One day by the table as well, so the rule changes nothing.
    ['Sunday', '2027-01-24 09:00', 100, false],
    ['Thursday', '2027-01-21 16:00', 300, false],
  ])('picked up on %s', (_name, pickup, factor, isWeekendRate) => {
    expect(factorAt(northlight, pickup, monday)).toMatchObject({ factor, isWeekendRate });
  });

  it.each([
    ['2027-01-23 09:00', 200],
    ['2027-01-24 09:00', 200],
  ])('from %s on bills the Monday as well when the gear is late', (pickup, factor) => {
    expect(factorAt(northlight, pickup, '2027-01-25 10:01').factor).toBe(factor);
  });

  it('begins at a moment, also when the clock shows an earlier time again', () => {
    // On Friday 25 October 2019 the clock in Amman went from 01:00 back to 00:00.
    const amman = 'Asia/Amman';
    const rules = { ...calendarHouse, weekend: { ...weekend, fromMinute: 30 } };
    const first = at('2019-10-25 00:45', amman);
    const end = at('2019-10-28 09:00', amman);
    const factorFrom = (start: number) => billingFactor({ start, end }, rules, amman).factor;
    expect(factorFrom(first)).toBe(100);
    // Half an hour later, at the second 00:15.
    expect(factorFrom(first + 30 * 60_000)).toBe(100);
    // The first 00:15 and 00:30.
    expect(factorFrom(first - 30 * 60_000)).toBe(300);
    expect(factorFrom(first - 15 * 60_000)).toBe(100);
  });

  it('begins after the gap when the clock skips its time', () => {
    // On Friday 27 March 2026 the clock in Jerusalem goes from 02:00 to 03:00, so 02:30 becomes 03:30.
    const zone = 'Asia/Jerusalem';
    const house = { zone, rules: { ...calendarHouse, weekend: { ...weekend, fromMinute: 150 } } };
    expect(factorAt(house, '2026-03-27 03:29', '2026-03-30 09:00').factor).toBe(300);
    expect(factorAt(house, '2026-03-27 03:30', '2026-03-30 09:00').factor).toBe(100);
  });

  it('does not help in the middle of a rental', () => {
    // Two weekends are in it: Monday to the Wednesday after the next one, so 7 + 7 + 2 days.
    expect(factorAt(northlight, '2027-01-11 09:00', '2027-01-27 10:00')).toEqual({
      chargeableDays: 16,
      factor: 800,
      isWeekendRate: false,
    });
  });

  it('can cost less than one day, and then a pickup on Monday is dearer than one on Sunday', () => {
    const rules = { ...calendarHouse, weekend: { ...weekend, factor: 50 } };
    const house = { rules, zone: losAngeles };
    expect(factorAt(house, '2027-01-24 09:00', '2027-01-25 09:30').factor).toBe(50);
    expect(factorAt(house, '2027-01-25 09:00', '2027-01-25 09:30').factor).toBe(100);
  });

  it('is not used when the table is cheaper', () => {
    const rules = { ...calendarHouse, weekend: { ...weekend, factor: 350 } };
    const house = { rules, zone: losAngeles };
    expect(factorAt(house, '2027-01-22 16:00', monday)).toMatchObject({
      factor: 300,
      isWeekendRate: false,
    });
  });

  it('can be missing at a house that counts calendar days', () => {
    const house = { rules: { ...calendarHouse, weekend: null }, zone: losAngeles };
    expect(factorAt(house, '2027-01-22 16:00', monday)).toMatchObject({
      factor: 300,
      isWeekendRate: false,
    });
  });

  it('goes by the day in the zone', () => {
    // Friday 16:00 in Los Angeles is Saturday 04:00 in Dubai.
    const period = {
      start: at('2027-01-22 16:00', losAngeles),
      end: at('2027-01-23 12:00', losAngeles),
    };
    const rules = { ...calendarHouse, weekend: { ...weekend, factor: 120 } };
    expect(billingFactor(period, rules, losAngeles).factor).toBe(120);
    // There it is back on Sunday at 00:00, after one day.
    expect(billingFactor(period, rules, dubai).factor).toBe(100);
  });
});

describe('the rules of a house and the table of a line', () => {
  /** What a caller does whose lines have different tables. It compiles only if the two types fit together. */
  function rulesOf(house: DayRules, factors: FactorTable): BillingRules {
    return { ...house, factors };
  }

  it('are put together for each line, with the same days', () => {
    const period = {
      start: at('2027-01-25 09:00', losAngeles),
      end: at('2027-02-01 10:00', losAngeles),
    };
    const { factors: _, ...house } = calendarHouse;
    const lines = [threeDayWeek, fourDayWeek].map((factors) =>
      billingFactor(period, rulesOf(house, factors), losAngeles),
    );
    expect(lines.map(({ factor }) => factor)).toEqual([300, 400]);
    // The days need no table.
    expect(chargeableDays(period, house, losAngeles)).toBe(7);
    expectTypeOf(chargeableDays).parameter(1).toEqualTypeOf<DayRules>();
  });

  it('count in hundredths of a day rate', () => {
    const factors: FactorTable = [oneDayRate, 200, 300, 300, 300, 300, 300];
    const house = { rules: { ...calendarHouse, factors }, zone: losAngeles };
    expect(factorAt(house, '2027-01-12 09:00', '2027-01-13 10:00').factor).toBe(oneDayRate);
    expect(oneDayRate).toBe(100);
  });
});

describe('values that are refused', () => {
  const start = at('2027-01-22 16:00', losAngeles);
  const end = at('2027-01-25 10:00', losAngeles);
  const code = billingErrorCode;

  function codeOf(rules: BillingRules, period = { start, end }): string[] {
    return [billingFactor, chargeableDays].map((operation) => {
      try {
        operation(period, rules, losAngeles);
      } catch (error) {
        if (error instanceof BillingError) {
          return error.code;
        }
        throw error;
      }
      return 'did not throw';
    });
  }

  it('have an error with a name and a message', () => {
    const error = new BillingError(code.invalidPeriod, 'why');
    expect([error.name, error.message]).toEqual(['BillingError', 'why']);
  });

  it.each([
    ['no length', start, start],
    ['an end before its start', end, start],
    ['an end that is no number', start, Number.NaN],
    ['a start that is no number', Number.NaN, end],
    ['no end', start, Number.POSITIVE_INFINITY],
  ])('a period with %s', (_name, from, to) => {
    for (const rules of [calendarHouse, periodHouse]) {
      expect(codeOf(rules, { start: from, end: to })).toEqual([
        code.invalidPeriod,
        code.invalidPeriod,
      ]);
    }
  });

  it.each<[string, FactorTable]>([
    ['a zero', [0, 200, 300, 300, 300, 300, 300]],
    ['a zero for the week', [100, 200, 300, 300, 300, 300, 0]],
    ['a fraction', [100, 150.5, 300, 300, 300, 300, 300]],
    ['no number', [100, 200, 300, 300, 300, 300, Number.NaN]],
    ['a number that is not exact any more', [100, 200, 300, 300, 300, 300, 2 ** 53]],
    ['a fall on day 2', [200, 100, 300, 300, 300, 300, 300]],
    ['a fall on day 3', [100, 300, 200, 300, 300, 300, 300]],
    ['a fall on day 4', [100, 200, 300, 200, 300, 300, 300]],
    ['a fall on day 5', [100, 200, 300, 400, 300, 400, 400]],
    ['a fall on day 6', [100, 200, 300, 400, 500, 400, 500]],
  ])('a table with %s', (_name, factors) => {
    for (const house of [calendarHouse, periodHouse]) {
      // The days do not depend on the table.
      expect(codeOf({ ...house, factors })).toEqual([code.invalidFactors, 'did not throw']);
    }
  });

  it.each([
    ['six factors', [100, 200, 300, 300, 300, 300]],
    ['eight factors', [100, 200, 300, 300, 300, 300, 300, 300]],
    ['no factors', []],
  ])('a table with %s, as it can come from elsewhere', (_name, factors) => {
    // `JSON.parse` stands for data that no type has seen.
    const rules = { ...calendarHouse, factors: JSON.parse(JSON.stringify(factors)) };
    expect(codeOf(rules)).toEqual([code.invalidFactors, 'did not throw']);
  });

  it.each([
    ['a factor of zero', { fromMinute: 900, factor: 0 }],
    ['a factor that is no whole number', { fromMinute: 900, factor: 99.5 }],
    ['a factor that is not exact any more', { fromMinute: 900, factor: 2 ** 53 }],
    ['a minute before the day', { fromMinute: -1, factor: 100 }],
    ['a minute after the day', { fromMinute: 1440, factor: 100 }],
    ['half a minute', { fromMinute: 900.5, factor: 100 }],
  ])('a weekend rule with %s', (_name, wrong) => {
    const rules = { ...calendarHouse, weekend: wrong };
    expect(codeOf(rules)).toEqual([code.invalidWeekend, code.invalidWeekend]);
    // Also for a rental that it does not touch.
    const tuesday = { start: at('2027-01-19 09:00', losAngeles), end: start };
    expect(codeOf(rules, tuesday)).toEqual([code.invalidWeekend, code.invalidWeekend]);
  });

  it('a weekend rule at a house that counts periods of 24 hours', () => {
    const refused = code.weekendNeedsCalendarDays;
    expect(codeOf({ ...periodHouse, ...{ weekend } })).toEqual([refused, refused]);
    expect(codeOf({ ...periodHouse, ...{ weekend: null } })).toEqual([
      'did not throw',
      'did not throw',
    ]);
  });

  it.each([-1, 1440, 90.5, Number.NaN])('a cut-off time at minute %d', (cutOffMinute) => {
    const rules = { ...calendarHouse, cutOffMinute };
    expect(codeOf(rules)).toEqual([code.invalidCutOff, code.invalidCutOff]);
    expect(() => chargeableDays({ start, end }, rules, losAngeles)).toThrow('A cut-off time');
  });

  it('but not a weekend rule for the whole Friday', () => {
    const rules = { ...calendarHouse, weekend: { ...weekend, fromMinute: 0 } };
    const midnight = at('2027-01-22 00:00', losAngeles);
    expect(billingFactor({ start: midnight, end }, rules, losAngeles).factor).toBe(100);
  });

  it('but not a weekend rule at the last minute of Friday', () => {
    const rules = { ...calendarHouse, weekend: { ...weekend, fromMinute: 1439 } };
    expect(billingFactor({ start, end }, rules, losAngeles).factor).toBe(300);
    const late = at('2027-01-22 23:59', losAngeles);
    expect(billingFactor({ start: late, end }, rules, losAngeles).factor).toBe(100);
  });
});
