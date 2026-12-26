'use client';

import { BreadcrumbItem, Breadcrumbs } from '@astryxdesign/core/Breadcrumbs';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Timestamp } from '@astryxdesign/core/Timestamp';
import type { Location } from '@gaffyard/contracts/location';
import { type DayHours, weekdaySchema } from '@gaffyard/contracts/opening-hours';
import type { Permission } from '@gaffyard/contracts/permission';
import { PageHeader } from '@gaffyard/ui/PageHeader';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { can } from '@/shared/auth/can';
import { usePageLocale } from '@/shared/i18n/use-page-locale';
import { useTenantTimeZone } from '@/shared/i18n/use-tenant-time-zone';
import { localePath, routes } from '@/shared/lib/routes';
import { useTitleFocus } from '@/shared/lib/use-title-focus';
import { LocationLoader } from './location-loader';
import { useDeleteDialog } from './use-delete-dialog';

/** Loaded after the page, but not with the first press: a dialog that is there knows where to return the focus. */
const DeleteLocationDialog = dynamic(
  () => import('./delete-location-dialog').then((module) => module.DeleteLocationDialog),
  { ssr: false },
);

interface LocationScreenProps {
  /** As it is in the URL, so it can be anything. */
  readonly locationId: string;
  readonly permissions: readonly Permission[];
}

export function LocationScreen({ locationId, permissions }: LocationScreenProps) {
  return (
    <LocationLoader locationId={locationId}>
      {(location) => <LocationDetails location={location} permissions={permissions} />}
    </LocationLoader>
  );
}

/** Two cards side by side, and below each other where there is no room for both. */
function LocationDetails({
  location,
  permissions,
}: {
  readonly location: Location;
  readonly permissions: readonly Permission[];
}) {
  const t = useTranslations('locations');
  const format = useFormatter();
  const timeZone = useTenantTimeZone();
  const locale = usePageLocale();
  const router = useRouter();
  const title = useTitleFocus();
  const deletion = useDeleteDialog();
  const { id, name, address, openingHours, prepBays, createdAt, updatedAt } = location;
  const { street, city, region, postalCode } = address;
  const addressLines = Object.entries({ street, city, region, postalCode }).filter(
    ([, line]) => line !== '',
  );

  return (
    <VStack gap={4}>
      <Breadcrumbs>
        <BreadcrumbItem href={localePath(locale, routes.locations)}>
          {t('list.title')}
        </BreadcrumbItem>
        <BreadcrumbItem isCurrent>{name}</BreadcrumbItem>
      </Breadcrumbs>
      <PageHeader
        ref={title}
        title={name}
        actions={
          <>
            {can(permissions, 'location.delete') && (
              <Button
                label={t('remove.action')}
                variant="destructive"
                onClick={() => deletion.open(location)}
              />
            )}
            {can(permissions, 'location.update') && (
              <Button label={t('edit')} href={localePath(locale, routes.editLocation(id))} />
            )}
          </>
        }
      />
      <Grid columns={{ minWidth: 280, repeat: 'fit' }} gap={4}>
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2}>{t('detail.details')}</Heading>
            <MetadataList>
              <MetadataListItem label={t('detail.address')}>
                {/* One below the other, because the order in a line depends on the country. */}
                <VStack>
                  {addressLines.map(([part, line]) => (
                    <Text key={part}>{line}</Text>
                  ))}
                </VStack>
              </MetadataListItem>
              <MetadataListItem label={t('detail.prepBays')}>
                {format.number(prepBays)}
              </MetadataListItem>
              <MetadataListItem label={t('detail.createdAt')}>
                <Timestamp value={createdAt} format="date" timezoneID={timeZone} type="body" />
              </MetadataListItem>
              <MetadataListItem label={t('detail.updatedAt')}>
                <Timestamp
                  value={updatedAt}
                  format="date_time"
                  timezoneID={timeZone}
                  isTimezoneShown
                  type="body"
                />
              </MetadataListItem>
            </MetadataList>
          </VStack>
        </Card>
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2}>{t('detail.openingHours')}</Heading>
            <MetadataList>
              {weekdaySchema.options.map((day) => (
                <MetadataListItem key={day} label={t(`days.${day}`)}>
                  <Hours hours={openingHours[day]} />
                </MetadataListItem>
              ))}
            </MetadataList>
          </VStack>
        </Card>
      </Grid>
      <DeleteLocationDialog
        {...deletion.dialog}
        onDeleted={() => router.push(localePath(locale, routes.locations))}
      />
    </VStack>
  );
}

function Hours({ hours }: { readonly hours: DayHours | null }) {
  const t = useTranslations('locations.detail');
  const format = useFormatter();
  if (!hours) {
    return t('closed');
  }
  // A time of day has no date and no zone. Both are made up here and left out of the text.
  const clock = (time: string) => {
    const moment = new Date(`1970-01-01T${time}:00.000Z`);
    // An answer can have a text that is no time (DEC-44).
    return Number.isNaN(moment.getTime())
      ? time
      : format.dateTime(moment, 'clock', { timeZone: 'UTC' });
  };
  return t('hours', { opens: clock(hours.opens), closes: clock(hours.closes) });
}
