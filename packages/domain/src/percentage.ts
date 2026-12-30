import { PriceError, type PricePlace, priceErrorCode } from './price-error.ts';

/**
 * A share of a price, in whole hundredths of a percent: 7.5 % is `{ hundredthsOfPercent: 750 }`. It is
 * never a bare number, because 20 could be meant as 20 % and be read as 0.2 %, and because the factors of
 * `billing-factor.ts` are hundredths of something else.
 */
export interface Percentage {
  readonly hundredthsOfPercent: number;
}

export const fullPercentage: Percentage = { hundredthsOfPercent: 10_000 };

export function refusePercentage(percentage: Percentage, place: PricePlace | null = null): void {
  // Without one in data that comes from elsewhere, or with a bare number, this is no number either.
  const value = percentage?.hundredthsOfPercent;
  if (!Number.isInteger(value) || value < 0 || value > fullPercentage.hundredthsOfPercent) {
    throw new PriceError(
      priceErrorCode.invalidPercentage,
      `A percentage is a whole number of hundredths of a percent from 0 to ${fullPercentage.hundredthsOfPercent}, got ${value}`,
      place,
    );
  }
}
