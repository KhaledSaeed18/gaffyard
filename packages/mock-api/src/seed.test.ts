import { locationInputSchema, locationSchema } from '@gaffyard/contracts/location';
import { isLocationNameTaken } from '@gaffyard/domain/location';
import { describe, expect, it } from 'vitest';
import { createSeed } from './seed.ts';
import { tenants } from './tenants.ts';

describe.each(tenants)('the seed of $slug', (tenant) => {
  const { locations } = createSeed(tenant);

  it('is the same every time', () => {
    expect(createSeed(tenant)).toEqual({ locations });
  });

  it('keeps to the contract and belongs to the tenant', () => {
    for (const location of locations) {
      expect(locationSchema.parse(location)).toEqual(location);
      expect(locationInputSchema.safeParse(location).success).toBe(true);
      expect(location.tenantId).toBe(tenant.id);
    }
  });

  it('has more than two pages of ten, with unique ids and names', () => {
    expect(locations.length).toBeGreaterThan(20);
    expect(new Set(locations.map(({ id }) => id)).size).toBe(locations.length);
    for (const location of locations) {
      expect(
        isLocationNameTaken(
          location,
          locations.filter((other) => other !== location),
        ),
      ).toBe(false);
    }
  });
});

it('gives no id to two tenants', () => {
  const ids = tenants.flatMap((tenant) => createSeed(tenant).locations.map(({ id }) => id));
  expect(tenants.length).toBeGreaterThan(1);
  expect(new Set(ids).size).toBe(ids.length);
});
