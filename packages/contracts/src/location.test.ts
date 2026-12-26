import { describe, expect, it } from 'vitest';
import { fieldErrorsOf } from './field-error.ts';
import { locationEndpoints, locationInputSchema, locationSchema } from './location.ts';

const day = { opens: '08:00', closes: '18:00' };
const input = {
  name: 'Burbank',
  address: { street: '1 Olive Avenue', city: 'Burbank', region: 'CA', postalCode: '91502' },
  openingHours: {
    monday: day,
    tuesday: day,
    wednesday: day,
    thursday: day,
    friday: day,
    saturday: null,
    sunday: null,
  },
  prepBays: 4,
};

describe('locationInputSchema', () => {
  it('removes spaces around a text, and accepts an address without a region or a code', () => {
    const address = { ...input.address, region: ' ', postalCode: '' };
    expect(locationInputSchema.parse({ ...input, name: '  Burbank ', address })).toEqual({
      ...input,
      address: { ...address, region: '' },
    });
  });

  it.each([
    [{ name: '  ' }, 'name', 'required'],
    [{ name: 'x'.repeat(81) }, 'name', 'too_long'],
    [{ address: { ...input.address, city: '' } }, 'address.city', 'required'],
    [{ prepBays: -1 }, 'prepBays', 'too_small'],
    [{ prepBays: 100 }, 'prepBays', 'too_big'],
    [{ prepBays: 1.5 }, 'prepBays', 'invalid'],
    [
      { openingHours: { ...input.openingHours, monday: { opens: '8', closes: '18:00' } } },
      'openingHours.monday.opens',
      'invalid_time',
    ],
  ])('rejects %j', (change, path, code) => {
    const { error } = locationInputSchema.safeParse({ ...input, ...change });
    expect(error && fieldErrorsOf(error)).toMatchObject({ [path]: [{ code }] });
  });
});

describe('locationSchema', () => {
  const location = {
    ...input,
    id: 'loc_1',
    tenantId: 'ten_1',
    version: 1,
    createdAt: '2026-06-01T09:30:00.000Z',
    updatedAt: '2026-06-01T09:30:00.000Z',
  };

  it('accepts a record that is older than a rule of the input', () => {
    const older = {
      ...location,
      name: ` ${'x'.repeat(81)}`,
      address: { ...input.address, city: '' },
      openingHours: { ...input.openingHours, monday: { opens: '18:00', closes: '02:00' } },
      prepBays: 100,
    };
    expect(locationInputSchema.safeParse(older).success).toBe(false);
    expect(locationSchema.parse(older)).toEqual(older);
  });

  it.each([{ prepBays: 1.5 }, { name: null }, { openingHours: { monday: day } }, { version: 0 }])(
    'rejects another shape, %j',
    (change) => {
      expect(locationSchema.safeParse({ ...location, ...change }).success).toBe(false);
    },
  );
});

describe('the query of the list', () => {
  const { query } = locationEndpoints.listLocations;

  it('has defaults', () => {
    expect(query.parse({})).toEqual({ limit: 25, sort: 'name' });
  });

  it('reads the text of a URL', () => {
    const parameters = {
      limit: '10',
      cursor: 'abc',
      sort: '-prepBays',
      'filter[search]': ' bur ',
      'filter[openOn]': 'saturday',
    };
    expect(query.parse(parameters)).toEqual({ ...parameters, limit: 10, 'filter[search]': 'bur' });
  });

  it.each([{ sort: 'address' }, { limit: '101' }, { 'filter[openOn]': 'someday' }])(
    'rejects %j',
    (parameters) => {
      expect(query.safeParse(parameters).success).toBe(false);
    },
  );
});

it('names the version that a deletion is based on', () => {
  const { query } = locationEndpoints.deleteLocation;
  expect(query.parse({ version: '3' })).toEqual({ version: 3 });
  expect(query.safeParse({}).success).toBe(false);
  expect(query.safeParse({ version: '0' }).success).toBe(false);
});
