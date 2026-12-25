// Allowed: the seed, the business rules and the contract.
import { money } from '../../contracts/src/money.ts';
import { price } from '../../domain/src/price.ts';
import { tenants } from './tenants.ts';

export const all = [money, price, tenants];
