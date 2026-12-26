import type { Tenant } from '@gaffyard/contracts/tenant';

const base = 32;
const timeLength = 10;
const randomLength = 16;
const seedNumberLength = 4;

/** The part of an id after its prefix. Ids that were made later sort later (doc 03, section 4). */
export function newIdBody(now: Date): string {
  const random = crypto.getRandomValues(new Uint8Array(randomLength));
  return timePart(now) + Array.from(random, (byte) => (byte % base).toString(base)).join('');
}

/**
 * The same for the same tenant, moment and number, for seed data. An id belongs to one tenant, so that
 * one that gets to another is unknown there.
 */
export function seedIdBody(tenantId: Tenant['id'], moment: Date, index: number): string {
  const tenant = tenantId.slice(tenantId.indexOf('_') + 1);
  return timePart(moment) + tenant + index.toString(base).padStart(seedNumberLength, '0');
}

function timePart(moment: Date): string {
  return moment.getTime().toString(base).padStart(timeLength, '0');
}
