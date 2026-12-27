import { parseRows, type Seed, type Store, tableNames } from '@gaffyard/mock-api/store';

/**
 * Goes up with every change of the seed or of the shape of a table. The browser then gets the new seed
 * for its old data. A test keeps the two together.
 */
export const schemaVersion = 2;

/**
 * Keeps the records in IndexedDB, so they survive a reload and all tabs see the same ones. Every request
 * reads them again, and a change is one transaction: the browser lets no other tab write in between, so
 * two tabs cannot undo each other's work or take the same name (DEC-23).
 *
 * `onReplaced` runs when a tab with another version of the app takes the database over. Every request
 * of this page fails from then on.
 */
export async function openIndexedDbStore(
  name: string,
  seed: Seed,
  onReplaced: () => void = () => undefined,
): Promise<Store> {
  const database = await openOrReplace(name, seed);
  database.onversionchange = () => {
    // Without this, the other tab would wait for this one.
    database.close();
    onReplaced();
  };
  return {
    read: async (table) => {
      const rows = database.transaction(table).objectStore(table).getAll();
      return parseRows(table, await resultOf(rows));
    },
    change: async (table, decide) => {
      const transaction = database.transaction(table, 'readwrite');
      const done = completionOf(transaction);
      const rows = transaction.objectStore(table);
      // The transaction stays open until this function waits for something else than the database.
      const { result, put, remove } = decide(parseRows(table, await resultOf(rows.getAll())));
      if (put) {
        rows.put(put);
      }
      if (remove) {
        rows.delete(remove);
      }
      await done;
      return result;
    },
    reset: async () => {
      const transaction = database.transaction(tableNames, 'readwrite');
      const done = completionOf(transaction);
      for (const table of tableNames) {
        transaction.objectStore(table).clear();
      }
      fill(transaction, seed);
      await done;
    },
  };
}

/**
 * A browser never opens a database with a lower version. That happens after the app has gone back to an
 * earlier version, and this code does not know what is in there, so it starts again from the seed.
 */
async function openOrReplace(name: string, seed: Seed): Promise<IDBDatabase> {
  try {
    return await open(name, seed);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'VersionError')) {
      throw error;
    }
    await resultOf(indexedDB.deleteDatabase(name));
    return open(name, seed);
  }
}

function open(name: string, seed: Seed): Promise<IDBDatabase> {
  const request = indexedDB.open(name, schemaVersion);
  request.onupgradeneeded = () => {
    const { result: database, transaction } = request;
    for (const table of database.objectStoreNames) {
      database.deleteObjectStore(table);
    }
    for (const table of tableNames) {
      database.createObjectStore(table, { keyPath: 'id' });
    }
    // Part of the upgrade, so a second tab never sees an empty database.
    if (transaction) {
      fill(transaction, seed);
    }
  };
  return resultOf(request);
}

function fill(transaction: IDBTransaction, seed: Seed): void {
  for (const table of tableNames) {
    const rows = transaction.objectStore(table);
    for (const row of seed[table]) {
      rows.put(row);
    }
  }
}

function resultOf<Result>(request: IDBRequest<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function completionOf(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}
