import type { Location, LocationInput } from '@gaffyard/contracts/location';
import type { OpeningHours, Weekday } from '@gaffyard/contracts/opening-hours';

/**
 * Whether another location already has the name. Staff pick a location by its name, so two that differ
 * only in capitals, in spaces or in how a letter is encoded count as the same.
 */
export function isLocationNameTaken(
  { name }: Pick<LocationInput, 'name'>,
  others: Iterable<Pick<Location, 'name'>>,
): boolean {
  const key = nameKey(name);
  for (const other of others) {
    if (nameKey(other.name) === key) {
      return true;
    }
  }
  return false;
}

/** A house keeps at least one location: every order is picked up from one and returned to one. */
export function canDeleteLocation(numberOfLocations: number): boolean {
  return numberOfLocations > 1;
}

export function isOpenOn(openingHours: OpeningHours, day: Weekday): boolean {
  return openingHours[day] !== null;
}

/**
 * Two names with the same key are the same name. A database needs it for a unique index, and a search
 * looks for the key of what was typed in the keys of the names.
 */
export function nameKey(name: string): string {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}
