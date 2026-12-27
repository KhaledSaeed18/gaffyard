'use client';

import { Card } from '@astryxdesign/core/Card';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  type Location,
  type LocationInput,
  locationInputSchema,
  locationLimits,
} from '@gaffyard/contracts/location';
import { useFormatter, useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { RecordForm } from '@/shared/form/record-form';
import { useRecordForm } from '@/shared/form/use-record-form';
import { useTenantTimeZone } from '@/shared/i18n/use-tenant-time-zone';
import { OpeningHoursFields } from './opening-hours-fields';

type RecordFormProps = ComponentProps<typeof RecordForm>;
type RecordFormOptions = Parameters<typeof useRecordForm<LocationInput, Location>>[0];

type LocationFormProps = Pick<
  RecordFormProps,
  'titleRef' | 'title' | 'submitLabel' | 'onReload' | 'onCancel'
> &
  Pick<RecordFormOptions, 'defaultValues' | 'save' | 'onSaved' | 'newer'>;

/** For a new location and for a change of one. Cards and fields are side by side where there is room. */
export function LocationForm({ defaultValues, save, onSaved, newer, ...frame }: LocationFormProps) {
  const t = useTranslations('locations.form');
  const format = useFormatter();
  const timeZone = useTenantTimeZone();
  const { form, saving } = useRecordForm({
    defaultValues,
    schema: locationInputSchema,
    save,
    onSaved,
    newer,
    errorTitle: t('saveError'),
  });
  return (
    <form.AppForm>
      <RecordForm {...frame} saving={saving}>
        <Grid columns={{ minWidth: 280, repeat: 'fit' }} gap={4}>
          <Card padding={4}>
            <VStack gap={3}>
              <Heading level={2}>{t('identity')}</Heading>
              <FormLayout defaultOptionality="required">
                <form.AppField name="name">
                  {(field) => (
                    <field.TextField label={t('name')} description={t('nameHint')} isRequired />
                  )}
                </form.AppField>
                <form.AppField name="prepBays">
                  {(field) => (
                    <field.NumberField
                      label={t('prepBays')}
                      description={t('prepBaysHint', {
                        max: format.number(locationLimits.prepBays),
                      })}
                      isRequired
                      isIntegerOnly
                      hasNumberSteppers
                    />
                  )}
                </form.AppField>
              </FormLayout>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={3}>
              <Heading level={2}>{t('address')}</Heading>
              <FormLayout defaultOptionality="required">
                <form.AppField name="address.street">
                  {(field) => <field.TextField label={t('street')} isRequired />}
                </form.AppField>
                <form.AppField name="address.city">
                  {(field) => <field.TextField label={t('city')} isRequired />}
                </form.AppField>
                <form.AppField name="address.region">
                  {(field) => <field.TextField label={t('region')} isOptional />}
                </form.AppField>
                <form.AppField name="address.postalCode">
                  {(field) => <field.TextField label={t('postalCode')} isOptional />}
                </form.AppField>
              </FormLayout>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={3}>
              <Heading level={2}>{t('openingHours')}</Heading>
              <Text type="supporting">{t('openingHoursHint', { timeZone })}</Text>
              <OpeningHoursFields form={form} />
            </VStack>
          </Card>
        </Grid>
      </RecordForm>
    </form.AppForm>
  );
}
