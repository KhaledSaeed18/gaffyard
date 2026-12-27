import { describe, expect, it } from 'vitest';
import { createSeed } from './seed.ts';
import { createMemoryStore, parseRows } from './store.ts';
import { tenants } from './tenants.ts';

const [tenant] = tenants;
if (!tenant) {
  throw new Error('The demo tenants are gone');
}
const seed = createSeed(tenant);

describe('createMemoryStore', () => {
  it('writes nothing when the decision throws', async () => {
    const store = createMemoryStore(seed);
    const change = store.change('locations', () => {
      throw new Error('no');
    });
    await expect(change).rejects.toThrow('no');
    expect((await store.read('locations')).size).toBe(seed.locations.length);
  });

  it('hands out rows that later changes do not touch', async () => {
    const store = createMemoryStore(seed);
    const before = await store.read('locations');
    await store.change('locations', (rows) => {
      const [first] = rows.values();
      return { result: null, ...(first && { remove: first.id }) };
    });
    expect(before.size).toBe(seed.locations.length);
    expect((await store.read('locations')).size).toBe(seed.locations.length - 1);
  });
});

it('reads kept rows and rejects those of another shape', () => {
  expect([...parseRows('locations', seed.locations).values()]).toEqual(seed.locations);
  expect(() => parseRows('locations', [{ id: 'loc_1' }])).toThrow();
});
