import '@gaffyard/contracts/zod-setup';
import { type Location, locationSchema } from '@gaffyard/contracts/location';
import { z } from 'zod';

/** The records of one tenant, by the name of their table. */
interface Tables {
  readonly locations: Location;
}

export type TableName = keyof Tables;

export type Rows<Name extends TableName> = ReadonlyMap<string, Tables[Name]>;

export type Seed = { readonly [Name in TableName]: readonly Tables[Name][] };

interface Change<Name extends TableName, Result> {
  readonly result: Result;
  readonly put?: Tables[Name];
  readonly remove?: Tables[Name]['id'];
}

/**
 * Where the mock API keeps its records. Each write is one record, never the whole table, so two hosts
 * of the same data, such as two tabs, do not undo each other's work (DEC-23).
 */
export interface Store {
  read<Name extends TableName>(table: Name): Promise<Rows<Name>>;
  /**
   * Decides on the rows as they are at this moment, and writes. Nothing else is written in between, so a
   * check of a version or of a unique name holds. That is why `decide` cannot wait for anything. When
   * it throws, nothing is written.
   */
  change<Name extends TableName, Result>(
    table: Name,
    decide: (rows: Rows<Name>) => Change<Name, Result>,
  ): Promise<Result>;
  /** Back to the seed data. */
  reset(): Promise<void>;
}

/** Exported for the test that asks for a new version of a stored database when one of them changes. */
export const rowSchemas: { readonly [Name in TableName]: z.ZodType<Tables[Name]> } = {
  locations: locationSchema,
};

export const tableNames = z.enum(['locations']).options satisfies readonly TableName[];

/** For rows from outside the code, such as those that a browser has kept. */
export function parseRows<Name extends TableName>(
  table: Name,
  values: readonly unknown[],
): Rows<Name> {
  const schema = rowSchemas[table];
  return new Map(
    values.map((value) => {
      const row = schema.parse(value);
      return [row.id, row];
    }),
  );
}

/** Lost when the process or the page ends. */
export function createMemoryStore(seed: Seed): Store {
  const fill = () => ({ locations: new Map(seed.locations.map((row) => [row.id, row])) });
  let tables: { readonly [Name in TableName]: Map<string, Tables[Name]> } = fill();
  return {
    read: async (table) => new Map(tables[table]),
    change: async (table, decide) => {
      const rows = tables[table];
      const { result, put, remove } = decide(rows);
      if (put) {
        rows.set(put.id, put);
      }
      if (remove) {
        rows.delete(remove);
      }
      return result;
    },
    reset: async () => {
      tables = fill();
    },
  };
}
