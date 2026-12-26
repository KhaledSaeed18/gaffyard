import type { LocationInput } from '@gaffyard/contracts/location';
import type { DayHours } from '@gaffyard/contracts/opening-hours';

/** What a day has when it is opened in the form. */
export const usualHours: DayHours = { opens: '09:00', closes: '18:00' };

export const newLocation: LocationInput = {
  name: '',
  address: { street: '', city: '', region: '', postalCode: '' },
  openingHours: {
    monday: usualHours,
    tuesday: usualHours,
    wednesday: usualHours,
    thursday: usualHours,
    friday: usualHours,
    saturday: null,
    sunday: null,
  },
  prepBays: 1,
};
