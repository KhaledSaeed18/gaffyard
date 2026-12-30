export const priceErrorCode = {
  invalidQuantity: 'invalid_quantity',
  quantityTooLarge: 'quantity_too_large',
  missingAmount: 'missing_amount',
  negativePrice: 'negative_price',
  emptyKit: 'empty_kit',
  unknownLineKind: 'unknown_line_kind',
  unknownGearKind: 'unknown_gear_kind',
  unknownDiscountKind: 'unknown_discount_kind',
  invalidPercentage: 'invalid_percentage',
  negativeDiscount: 'negative_discount',
  discountAbovePrice: 'discount_above_price',
} as const;

type PriceErrorCode = (typeof priceErrorCode)[keyof typeof priceErrorCode];

/** What an error is about: the order itself, or one of its lines, the first of which has the index 0. */
export type PricePlace = { readonly on: 'order' } | { readonly on: 'line'; readonly index: number };

/** Thrown when a line or a discount has no price. Callers branch on `code` (rule D8). */
export class PriceError extends Error {
  override readonly name = 'PriceError';
  readonly code: PriceErrorCode;
  /** `null` when a single price or percentage was asked about, and the caller knows which. */
  readonly place: PricePlace | null;

  constructor(code: PriceErrorCode, message: string, place: PricePlace | null = null) {
    super(message);
    this.code = code;
    this.place = place;
  }
}
