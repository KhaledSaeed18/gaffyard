import type { OpeningHours } from '@gaffyard/contracts/opening-hours';
import { describe, expect, it } from 'vitest';
import { canDeleteLocation, isLocationNameTaken, isOpenOn, nameKey } from './location.ts';

describe('isLocationNameTaken', () => {
  const others = [{ name: 'Burbank Main' }, { name: 'Café Studio' }, { name: 'مستودع القوز' }];

  it.each(['Burbank Main', ' burbank   MAIN ', 'Cafe\u0301 Studio', 'مستودع القوز'])(
    'finds %j',
    (name) => {
      expect(isLocationNameTaken({ name }, others)).toBe(true);
    },
  );

  it.each(['Burbank', 'Burbank Main 2', 'Cafe Studio'])('does not take %j for another', (name) => {
    expect(isLocationNameTaken({ name }, others)).toBe(false);
  });

  it('is false when there is no other location', () => {
    expect(isLocationNameTaken({ name: 'Burbank' }, [])).toBe(false);
  });
});

it('has one key for all ways to write a name', () => {
  expect(nameKey(' Cafe\u0301  STUDIO ')).toBe(nameKey('Café Studio'));
  expect(nameKey('Café Studio')).not.toBe(nameKey('Cafe Studio'));
});

it('keeps the last location of a house', () => {
  expect(canDeleteLocation(2)).toBe(true);
  expect(canDeleteLocation(1)).toBe(false);
});

it('knows the days a location is open on', () => {
  const day = { opens: '08:00', closes: '18:00' };
  const hours: OpeningHours = {
    monday: day,
    tuesday: day,
    wednesday: day,
    thursday: day,
    friday: day,
    saturday: day,
    sunday: null,
  };
  expect(isOpenOn(hours, 'saturday')).toBe(true);
  expect(isOpenOn(hours, 'sunday')).toBe(false);
});
