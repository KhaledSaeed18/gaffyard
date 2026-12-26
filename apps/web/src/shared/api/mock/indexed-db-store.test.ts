import { createHash } from 'node:crypto';
import { locationSchema } from '@gaffyard/contracts/location';
import { createSeed } from '@gaffyard/mock-api/seed';
import { tenants } from '@gaffyard/mock-api/tenants';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { schemaVersion } from './indexed-db-store';

it('has a new version for a new seed or a new shape', () => {
  const stored = [z.toJSONSchema(locationSchema), ...tenants.map(createSeed)];
  const hash = createHash('sha256').update(JSON.stringify(stored)).digest('hex').slice(0, 16);
  // When this fails: raise `schemaVersion` by one, then write the new pair here. Without that, a browser
  // that has been here before keeps its old records.
  expect({ schemaVersion, hash }).toEqual({ schemaVersion: 2, hash: '38bc0a61573a806a' });
});
