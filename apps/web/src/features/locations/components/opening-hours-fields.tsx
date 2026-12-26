'use client';

import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Grid } from '@astryxdesign/core/Grid';
import { VStack } from '@astryxdesign/core/Stack';
import { weekdaySchema } from '@gaffyard/contracts/opening-hours';
import { useTranslations } from 'next-intl';
import { withForm } from '@/shared/form/app-form';
import { newLocation, usualHours } from '../model/new-location';

/** One checkbox for each day, and its two times when the location is open. */
export const OpeningHoursFields = withForm({
  // For the type of the form only.
  defaultValues: newLocation,
  render: function OpeningHours({ form }) {
    const t = useTranslations('locations');
    return (
      <VStack gap={3}>
        {weekdaySchema.options.map((day) => (
          <form.AppField key={day} name={`openingHours.${day}`}>
            {(field) => (
              <VStack gap={2}>
                <CheckboxInput
                  label={t('form.open', { day: t(`days.${day}`) })}
                  value={field.state.value !== null}
                  onChange={(isOpen) => field.handleChange(isOpen ? usualHours : null)}
                />
                {field.state.value !== null && (
                  <Grid columns={{ minWidth: 120 }} gap={2}>
                    <form.AppField name={`openingHours.${day}.opens`}>
                      {(time) => (
                        <time.TimeField label={t('form.opens', { day: t(`days.${day}`) })} />
                      )}
                    </form.AppField>
                    <form.AppField name={`openingHours.${day}.closes`}>
                      {(time) => (
                        <time.TimeField label={t('form.closes', { day: t(`days.${day}`) })} />
                      )}
                    </form.AppField>
                  </Grid>
                )}
              </VStack>
            )}
          </form.AppField>
        ))}
      </VStack>
    );
  },
});
