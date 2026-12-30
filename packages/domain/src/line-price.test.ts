import type { Money } from '@gaffyard/contracts/money';
import { describe, expect, it } from 'vitest';
import { type DayRules, dayRule, type FactorTable } from './billing-factor.ts';
import {
  gearKind,
  isRentalLine,
  type LineKind,
  lineKind,
  plainPrice,
  type RentalRules,
  type RentedGear,
  rentalPrice,
} from './line-price.ts';
import { MoneyError, moneyErrorCode } from './money.ts';
import { PriceError, priceErrorCode } from './price-error.ts';
import { instantOf, minuteOf } from './zoned-time.ts';

const threeDayWeek: FactorTable = [100, 200, 300, 300, 300, 300, 300];
const fourDayWeek: FactorTable = [100, 200, 300, 400, 400, 400, 400];

const calendarDays: DayRules = {
  dayRule: dayRule.calendarDays,
  cutOffMinute: 10 * 60,
  weekend: { fromMinute: 15 * 60, factor: 100 },
};
const northlight: RentalRules = {
  dayRules: calendarDays,
  standardFactors: threeDayWeek,
  timeZone: 'America/Los_Angeles',
};
const dearWeekend: RentalRules = {
  ...northlight,
  dayRules: { ...calendarDays, weekend: { fromMinute: 15 * 60, factor: 150 } },
};
const sahra: RentalRules = {
  dayRules: { dayRule: dayRule.periodsOf24Hours },
  standardFactors: fourDayWeek,
  timeZone: 'Asia/Dubai',
};

const usd = (amount: number): Money => ({ amount, currency: 'USD' });
const aed = (amount: number): Money => ({ amount, currency: 'AED' });

function model(dayRate: Money, factors: FactorTable | null = null): RentedGear {
  return { kind: gearKind.model, dayRate, factors };
}

function periodOf(house: RentalRules, pickup: string, giveBack: string) {
  const [start = 0, end = 0] = [pickup, giveBack].map((local) =>
    instantOf({ day: local.slice(0, 10), minuteOfDay: minuteOf(local.slice(11)) }, house.timeZone),
  );
  return { start, end };
}

/** The rentals of the first table of doc 02, section 5, by their number of chargeable days. */
const rentals = {
  northlight: {
    1: ['2027-01-12 09:00', '2027-01-13 10:00'],
    2: ['2027-01-11 16:00', '2027-01-13 10:00'],
    7: ['2027-01-25 09:00', '2027-02-01 10:00'],
    8: ['2027-01-25 09:00', '2027-02-02 10:00'],
    30: ['2027-02-01 09:00', '2027-03-03 10:00'],
    44: ['2027-01-04 09:00', '2027-02-17 10:00'],
  },
  weekend: ['2027-01-22 16:00', '2027-01-25 10:00'],
  sahra: {
    1: ['2027-01-14 10:00', '2027-01-14 14:00'],
    3: ['2027-01-22 16:00', '2027-01-25 10:00'],
    7: ['2027-01-25 10:00', '2027-02-01 10:00'],
    17: ['2027-01-11 10:00', '2027-01-28 10:00'],
  },
} as const;

type Row = [
  name: string,
  house: RentalRules,
  gear: RentedGear,
  units: number,
  rental: readonly [pickup: string, giveBack: string],
  beforeTax: Money,
];

const camera = model(usd(60_000));
const kitParts = [
  { dayRate: usd(60_000), factors: null, quantity: 1 },
  { dayRate: usd(24_000), factors: null, quantity: 1 },
  { dayRate: usd(6_000), factors: null, quantity: 1 },
  { dayRate: usd(8_000), factors: null, quantity: 2 },
];

describe('lines before tax (the worked examples of doc 02, section 5)', () => {
  const { northlight: la, sahra: gulf, weekend } = rentals;
  const rows: Row[] = [
    ['A camera for one day', northlight, camera, 1, la[1], usd(60_000)],
    ['A lens set for two days', northlight, model(usd(40_000)), 1, la[2], usd(80_000)],
    ['A camera for a week, three-day week', northlight, camera, 1, la[7], usd(180_000)],
    ['A camera for a week, four-day week', sahra, model(aed(180_000)), 1, gulf[7], aed(720_000)],
    ['A camera for eight days', northlight, camera, 1, la[8], usd(240_000)],
    ['A light for two weeks and three days', sahra, model(aed(30_000)), 1, gulf[17], aed(330_000)],
    ['A lens set for a month', northlight, model(usd(40_000)), 1, la[30], usd(560_000)],
    ['A tripod for six weeks and two days', northlight, model(usd(6_000)), 1, la[44], usd(120_000)],
    [
      'A camera for a weekend without a weekend rule',
      sahra,
      model(aed(180_000)),
      1,
      gulf[3],
      aed(540_000),
    ],
    ['A lens for four hours', sahra, model(aed(90_000)), 1, gulf[1], aed(90_000)],
    [
      'A kit with a rate of its own',
      northlight,
      { kind: gearKind.kitWithRate, dayRate: usd(88_000) },
      1,
      la[2],
      usd(176_000),
    ],
    [
      'The same kit as the sum of its parts',
      northlight,
      { kind: gearKind.kitOfComponents, components: kitParts },
      1,
      la[2],
      usd(212_000),
    ],
    [
      'A kit for a week, as the sum of parts with two factor tables',
      northlight,
      {
        kind: gearKind.kitOfComponents,
        components: [
          { dayRate: usd(60_000), factors: null, quantity: 1 },
          { dayRate: usd(24_000), factors: fourDayWeek, quantity: 1 },
        ],
      },
      1,
      la[7],
      usd(276_000),
    ],
    [
      'The same kit for a week, with a rate of its own',
      northlight,
      { kind: gearKind.kitWithRate, dayRate: usd(76_000) },
      1,
      la[7],
      usd(228_000),
    ],
    [
      'A kit whose parts each end in half a cent',
      dearWeekend,
      {
        kind: gearKind.kitOfComponents,
        components: [
          { dayRate: usd(3_333), factors: null, quantity: 1 },
          { dayRate: usd(3_337), factors: null, quantity: 1 },
        ],
      },
      1,
      weekend,
      usd(10_006),
    ],
    [
      'A kit for a weekend, each part at its lower price',
      dearWeekend,
      {
        kind: gearKind.kitOfComponents,
        components: [
          // 1.2 by its table, which is less than the weekend.
          { dayRate: usd(10_000), factors: [100, 110, 120, 130, 130, 130, 130], quantity: 1 },
          // 1.5 for the weekend, which is less than the table.
          { dayRate: usd(10_000), factors: null, quantity: 1 },
        ],
      },
      1,
      weekend,
      usd(27_000),
    ],
    [
      'Three units whose price ends in half a cent',
      dearWeekend,
      model(usd(3_333)),
      3,
      weekend,
      usd(14_998),
    ],
  ];

  it.each(rows)('%s', (_name, house, gear, units, [pickup, giveBack], beforeTax) => {
    const { price } = rentalPrice(gear, units, periodOf(house, pickup, giveBack), house);
    expect(price).toEqual(beforeTax);
  });
});

describe('rentalPrice', () => {
  const week = periodOf(northlight, ...rentals.northlight[7]);

  it('says how each part of a kit came about, for all kits of the line', () => {
    const gear: RentedGear = {
      kind: gearKind.kitOfComponents,
      components: [
        { dayRate: usd(60_000), factors: null, quantity: 1 },
        { dayRate: usd(8_000), factors: fourDayWeek, quantity: 2 },
      ],
    };
    const billing = { chargeableDays: 7, factor: 300, isWeekendRate: false };
    expect(rentalPrice(gear, 3, week, northlight)).toEqual({
      price: usd(540_000 + 192_000),
      parts: [
        { units: 3, dayRate: usd(60_000), billing, price: usd(540_000) },
        {
          units: 6,
          dayRate: usd(8_000),
          billing: { ...billing, factor: 400 },
          price: usd(192_000),
        },
      ],
    });
  });

  it('uses the table of the model before that of the house', () => {
    const dayRate = usd(10_000);
    expect(rentalPrice(model(dayRate, fourDayWeek), 1, week, northlight).price).toEqual(
      usd(40_000),
    );
    expect(rentalPrice(model(dayRate), 1, week, northlight).price).toEqual(usd(30_000));
  });

  it('is exact up to the largest amount that can be stored', () => {
    // 9,007,199,254,740,989.75. In floating point, it would be 989 at the end.
    const factors: FactorTable = [175, 175, 175, 175, 175, 175, 175];
    const gear = model(usd(5_146_971_002_709_137), factors);
    expect(rentalPrice(gear, 1, week, northlight).price).toEqual(usd(9_007_199_254_740_990));
  });

  it('can be free', () => {
    expect(rentalPrice(model(usd(0)), 2, week, northlight).price).toEqual(usd(0));
  });
});

describe('plainPrice', () => {
  it.each([
    ['four rolls of tape', 2_400, 4, 9_600],
    ['a delivery', 12_000, 1, 12_000],
    ['something free', 0, 3, 0],
  ])('is the price times the quantity: %s', (_name, price, quantity, expected) => {
    expect(plainPrice(usd(price), quantity)).toEqual(usd(expected));
  });
});

describe('isRentalLine', () => {
  it('is for own gear and that of another house', () => {
    expect(Object.values(lineKind).filter((kind) => isRentalLine(kind))).toEqual([
      'rental',
      'sub_rental',
    ]);
  });

  it('refuses a kind that there is not, and names it', () => {
    const kind: LineKind = JSON.parse('"subrental"');
    expect(() => isRentalLine(kind)).toThrow('subrental');
  });
});

describe('prices that are refused', () => {
  const code = priceErrorCode;
  const week = periodOf(northlight, ...rentals.northlight[7]);

  function codeOf(operation: () => unknown): string {
    try {
      operation();
    } catch (error) {
      if (error instanceof PriceError || error instanceof MoneyError) {
        return error.code;
      }
      throw error;
    }
    return 'did not throw';
  }

  function kitOf(...components: { dayRate: Money; quantity: number }[]): RentedGear {
    return {
      kind: gearKind.kitOfComponents,
      components: components.map((component) => ({ ...component, factors: null })),
    };
  }

  it('have an error with a name and a message', () => {
    const error = new PriceError(code.emptyKit, 'why');
    expect([error.name, error.message, error.place]).toEqual(['PriceError', 'why', null]);
  });

  it.each([0, -1, 1.5, Number.NaN, 2 ** 53])('a quantity of %d', (quantity) => {
    const inKit = kitOf({ dayRate: usd(100), quantity });
    expect(codeOf(() => plainPrice(usd(100), quantity))).toBe(code.invalidQuantity);
    expect(codeOf(() => rentalPrice(camera, quantity, week, northlight))).toBe(
      code.invalidQuantity,
    );
    expect(codeOf(() => rentalPrice(inKit, 1, week, northlight))).toBe(code.invalidQuantity);
    // Also when there is nothing that it could count.
    expect(codeOf(() => rentalPrice(kitOf(), quantity, week, northlight))).toBe(
      code.invalidQuantity,
    );
  });

  it('a price below zero', () => {
    const inKit = kitOf({ dayRate: usd(100), quantity: 1 }, { dayRate: usd(-1), quantity: 1 });
    expect(codeOf(() => plainPrice(usd(-1), 1))).toBe(code.negativePrice);
    expect(codeOf(() => rentalPrice(model(usd(-1)), 1, week, northlight))).toBe(code.negativePrice);
    expect(codeOf(() => rentalPrice(inKit, 1, week, northlight))).toBe(code.negativePrice);
    expect(() => plainPrice(usd(-1), 1)).toThrow('got -1 minor units of USD');
  });

  it('more units than can be counted exactly, and not because of a factor', () => {
    const units = 90_071_992_547_409;
    // At the factor 1, so for one day.
    const day = periodOf(northlight, ...rentals.northlight[1]);
    const price = (gear: RentedGear, quantity: number) => () =>
      rentalPrice(gear, quantity, day, northlight);
    expect(price(model(usd(100)), units)().price).toEqual(usd(units * 100));
    for (const refused of [
      price(model(usd(100)), units + 1),
      price(model(usd(0)), 2 ** 52),
      price(kitOf({ dayRate: usd(1), quantity: 2 ** 52 }), 2 ** 52),
    ]) {
      expect(codeOf(refused)).toBe(code.quantityTooLarge);
      expect(refused).toThrow('units are too many');
    }
  });

  it('a kind of gear that there is not, and a missing amount', () => {
    const unknown: RentedGear = JSON.parse(
      '{"kind":"kit","dayRate":{"amount":1,"currency":"USD"}}',
    );
    const noRate: RentedGear = JSON.parse('{"kind":"model","factors":null}');
    const nothing: Money = JSON.parse('null');
    expect(codeOf(() => rentalPrice(unknown, 1, week, northlight))).toBe(code.unknownGearKind);
    expect(codeOf(() => rentalPrice(noRate, 1, week, northlight))).toBe(code.missingAmount);
    expect(codeOf(() => plainPrice(nothing, 1))).toBe(code.missingAmount);
  });

  it('a kit without components', () => {
    expect(codeOf(() => rentalPrice(kitOf(), 1, week, northlight))).toBe(code.emptyKit);
  });

  it('a kit with two currencies, a fraction of a cent, and more than can be counted exactly', () => {
    const mixed = kitOf({ dayRate: usd(1), quantity: 1 }, { dayRate: aed(1), quantity: 1 });
    const price = (gear: RentedGear, units: number) => () =>
      rentalPrice(gear, units, week, northlight);
    expect(codeOf(price(mixed, 1))).toBe(moneyErrorCode.currencyMismatch);
    expect(codeOf(price(model(usd(0.5)), 1))).toBe(moneyErrorCode.amountNotInteger);
    expect(codeOf(price(model(usd(2 ** 52)), 1))).toBe(moneyErrorCode.amountOutOfRange);
  });
});
