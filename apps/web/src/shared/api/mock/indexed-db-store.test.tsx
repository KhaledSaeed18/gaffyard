import { tenantIdSchema } from '@gaffyard/contracts/tenant';
import { createSeed } from '@gaffyard/mock-api/seed';
import { afterEach, describe, expect, it } from 'vitest';
import { openIndexedDbStore } from './indexed-db-store';

const seed = createSeed({ id: tenantIdSchema.parse('ten_store'), defaultLocale: 'en' });
const name = 'gy-store-test';
const total = seed.locations.length;

afterEach(() => {
  // The stores close their connections by themselves when the database goes.
  indexedDB.deleteDatabase(name);
});

const firstId = seed.locations[0]?.id;

describe('openIndexedDbStore', () => {
  it('starts with the seed and keeps changes for the next one that opens it', async () => {
    const store = await openIndexedDbStore(name, seed);
    expect((await store.read('locations')).size).toBe(total);
    await store.change('locations', () => ({ result: null, ...(firstId && { remove: firstId }) }));
    const later = await openIndexedDbStore(name, seed);
    expect((await later.read('locations')).size).toBe(total - 1);
    await later.reset();
    expect((await store.read('locations')).size).toBe(total);
  });

  it('decides on what another tab has just written', async () => {
    const tabs = [await openIndexedDbStore(name, seed), await openIndexedDbStore(name, seed)];
    // Each adds one to the number it finds, twenty times and all at once.
    const changes = Array.from({ length: 20 }, (_, index) =>
      tabs[index % 2]?.change('locations', (rows) => {
        const row = firstId && rows.get(firstId);
        if (!row) {
          throw new Error('The row is gone');
        }
        return { result: row.version, put: { ...row, version: row.version + 1 } };
      }),
    );
    const seen = await Promise.all(changes);
    expect(new Set(seen).size).toBe(20);
  });

  it('writes nothing when the decision throws', async () => {
    const store = await openIndexedDbStore(name, seed);
    const change = store.change('locations', () => {
      throw new Error('no');
    });
    await expect(change).rejects.toThrow('no');
    expect((await store.read('locations')).size).toBe(total);
  });
});
