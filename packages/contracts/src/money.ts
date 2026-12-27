import './zod-setup.ts';
import { z } from 'zod';
import { currencySchema } from './currency.ts';

/** An exact amount: an integer count of the currency's minor unit (rule T7), never a decimal. */
export const moneySchema = z.object({ amount: z.int(), currency: currencySchema }).readonly();

export type Money = z.infer<typeof moneySchema>;
