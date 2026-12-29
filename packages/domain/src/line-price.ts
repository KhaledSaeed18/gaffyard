import type { Money } from '@gaffyard/contracts/money';
import {
  type BillingFactor,
  billingFactor,
  type DayRules,
  type FactorTable,
  oneDayRate,
} from './billing-factor.ts';
import { addMoney, minorUnits, multiplyMoney, roundingMode } from './money.ts';
import type { RentalPeriod } from './rental-period.ts';

/*
 * What a line costs before discounts and tax (doc 02, section 5, rules 7 and 12). Rented gear costs a day
 * rate for each day that the billing factor counts, all else a plain price.
 */

export const priceErrorCode = {
  invalidQuantity: 'invalid_quantity',
  negativePrice: 'negative_price',
  emptyKit: 'empty_kit',
  invalidPercentage: 'invalid_percentage',
  negativeDiscount: 'negative_discount',
  discountAbovePrice: 'discount_above_price',
} as const;

type PriceErrorCode = (typeof priceErrorCode)[keyof typeof priceErrorCode];

/** Thrown when a line or a discount has no price. Callers branch on `code` (rule D8). */
export class PriceError extends Error {
  override readonly name = 'PriceError';
  readonly code: PriceErrorCode;

  constructor(code: PriceErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export const lineKind = {
  rental: 'rental',
  subRental: 'sub_rental',
  sale: 'sale',
  service: 'service',
  fee: 'fee',
} as const;

export type LineKind = (typeof lineKind)[keyof typeof lineKind];

/** Rented gear, of own stock or of another house. */
export function isRentalLine(kind: LineKind): boolean {
  return kind === lineKind.rental || kind === lineKind.subRental;
}

export const gearKind = {
  model: 'model',
  /** A kit with a day rate of its own. */
  kitWithRate: 'kit_with_rate',
  /** A kit that costs what its components cost. */
  kitOfComponents: 'kit_of_components',
} as const;

interface RatedModel {
  readonly dayRate: Money;
  /** That of the model or its category. `null` when neither has one: then the standard table counts. */
  readonly factors: FactorTable | null;
}

interface KitComponent extends RatedModel {
  /** Units in one kit. */
  readonly quantity: number;
}

export type RentedGear =
  | ({ readonly kind: typeof gearKind.model } & RatedModel)
  | { readonly kind: typeof gearKind.kitWithRate; readonly dayRate: Money }
  | {
      readonly kind: typeof gearKind.kitOfComponents;
      readonly components: readonly KitComponent[];
    };

/** What a house has set for all its rentals. */
export interface RentalRules {
  readonly dayRules: DayRules;
  readonly standardFactors: FactorTable;
  readonly timeZone: string;
}

interface RentalPart {
  /** On the whole line, so those of one kit times the number of kits. */
  readonly units: number;
  readonly billing: BillingFactor;
  readonly price: Money;
}

export interface RentalPrice {
  readonly price: Money;
  /** One for a model or a kit with a rate, or one for each component. They add up to the price. */
  readonly parts: readonly RentalPart[];
}

/** The price of rented gear, own or of another house, for all units together. */
export function rentalPrice(
  gear: RentedGear,
  quantity: number,
  period: RentalPeriod,
  { dayRules, standardFactors, timeZone }: RentalRules,
): RentalPrice {
  refuseQuantity(quantity);
  const parts = componentsOf(gear).map((component): RentalPart => {
    refuseQuantity(component.quantity);
    refuseNegativePrice(component.dayRate);
    const rules = { ...dayRules, factors: component.factors ?? standardFactors };
    const billing = billingFactor(period, rules, timeZone);
    const units = component.quantity * quantity;
    const days = { numerator: billing.factor * units, denominator: oneDayRate };
    return {
      units,
      billing,
      price: multiplyMoney(component.dayRate, days, roundingMode.halfEven),
    };
  });
  const [first, ...others] = parts;
  if (first === undefined) {
    throw new PriceError(priceErrorCode.emptyKit, 'A kit without components has no price');
  }
  return { price: others.reduce((sum, { price }) => addMoney(sum, price), first.price), parts };
}

/** The price of a sale, a service or a fee, which does not depend on the days. */
export function plainPrice(price: Money, quantity: number): Money {
  refuseQuantity(quantity);
  refuseNegativePrice(price);
  // Exact, so no rounding ever happens.
  return multiplyMoney(price, { numerator: quantity, denominator: 1 }, roundingMode.halfEven);
}

function componentsOf(gear: RentedGear): readonly KitComponent[] {
  switch (gear.kind) {
    case gearKind.model:
      return [{ dayRate: gear.dayRate, factors: gear.factors, quantity: 1 }];
    case gearKind.kitWithRate:
      // Its components can have different tables, so none of them is that of the kit.
      return [{ dayRate: gear.dayRate, factors: null, quantity: 1 }];
    case gearKind.kitOfComponents:
      return gear.components;
  }
}

function refuseQuantity(quantity: number): void {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new PriceError(
      priceErrorCode.invalidQuantity,
      `A quantity is a whole number from 1 on, got ${quantity}`,
    );
  }
}

export function refuseNegativePrice(price: Money): void {
  if (minorUnits(price) < 0n) {
    throw new PriceError(
      priceErrorCode.negativePrice,
      `A price is not below zero, got ${price.amount} minor units of ${price.currency}`,
    );
  }
}
