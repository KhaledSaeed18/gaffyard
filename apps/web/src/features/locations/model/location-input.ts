import type { Location, LocationInput } from '@gaffyard/contracts/location';

/**
 * What the form starts from. Not checked: a record can be older than a rule of the input, and the form
 * is where a person corrects it.
 */
export function inputOf({ name, address, openingHours, prepBays }: Location): LocationInput {
  return { name, address, openingHours, prepBays };
}
