import type { Location } from '@spike/contracts/locations';
import { locationSchema } from '@spike/contracts/locations';
import { z } from 'zod';

const snapshotSchema = z.object({ locations: z.array(locationSchema), sequence: z.number().int() });
type Snapshot = z.infer<typeof snapshotSchema>;

export interface Store {
  readonly locations: () => readonly Location[];
  readonly insert: (input: { name: string; code: string }) => Location;
  readonly snapshot: () => Snapshot;
  /** Replaces the whole state; returns false (and keeps the state) when the value is not a snapshot. */
  readonly restore: (value: unknown) => boolean;
  readonly reset: () => void;
  readonly subscribe: (listener: () => void) => () => void;
}

const SEED_NAMES = [
  'Alexandria',
  'Aswan',
  'Cairo',
  'Damietta',
  'Fayoum',
  'Giza',
  'Hurghada',
  'Ismailia',
  'Luxor',
  'Mansoura',
  'Suez',
  'Tanta',
];

function seed(): Snapshot {
  return snapshotSchema.parse({
    sequence: SEED_NAMES.length,
    locations: SEED_NAMES.map((name, index) => ({
      id: `loc_${String(index + 1).padStart(4, '0')}`,
      name,
      code: name.slice(0, 3).toUpperCase(),
      dailyRate: { amount: 100_000 + index * 5_000, currency: 'EGP' },
      version: 1,
    })),
  });
}

export function createStore(): Store {
  let state = seed();
  const listeners = new Set<() => void>();
  const commit = (next: Snapshot) => {
    state = next;
    for (const listener of listeners) listener();
  };
  return {
    locations: () => state.locations,
    insert: (input) => {
      const sequence = state.sequence + 1;
      const created = locationSchema.parse({
        id: `loc_${String(sequence).padStart(4, '0')}`,
        ...input,
        dailyRate: { amount: 100_000, currency: 'EGP' },
        version: 1,
      });
      commit({ sequence, locations: [...state.locations, created] });
      return created;
    },
    snapshot: () => state,
    restore: (value) => {
      const parsed = snapshotSchema.safeParse(value);
      if (parsed.success) state = parsed.data;
      return parsed.success;
    },
    reset: () => commit(seed()),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
