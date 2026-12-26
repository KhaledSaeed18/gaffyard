import { Link } from '@astryxdesign/core/Link';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { Timestamp } from '@astryxdesign/core/Timestamp';
import type { Location, LocationSort } from '@gaffyard/contracts/location';
import type { Permission } from '@gaffyard/contracts/permission';
import type { DataTableColumn } from '@gaffyard/ui/DataTable';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { can } from '@/shared/auth/can';
import { usePageLocale } from '@/shared/i18n/use-page-locale';
import { useTenantTimeZone } from '@/shared/i18n/use-tenant-time-zone';
import { localePath, routes } from '@/shared/lib/routes';
import type { SortKey } from '@/shared/list/table-sort';

interface LocationColumnsOptions {
  readonly permissions: readonly Permission[];
  readonly onDelete: (location: Location) => void;
}

/** The columns of the list. The one of the actions is there when the visitor has any of them. */
export function useLocationColumns({
  permissions,
  onDelete,
}: LocationColumnsOptions): readonly DataTableColumn<Location, SortKey<LocationSort>>[] {
  const t = useTranslations('locations');
  const format = useFormatter();
  const timeZone = useTenantTimeZone();
  const locale = usePageLocale();
  const router = useRouter();
  const canUpdate = can(permissions, 'location.update');
  const canDelete = can(permissions, 'location.delete');

  const actionsOf = (location: Location) => [
    ...(canUpdate
      ? [
          {
            label: t('edit'),
            onClick: () => router.push(localePath(locale, routes.editLocation(location.id))),
          },
        ]
      : []),
    ...(canDelete
      ? [
          {
            label: t('remove.action'),
            variant: 'destructive' as const,
            onClick: () => onDelete(location),
          },
        ]
      : []),
  ];

  return [
    {
      key: 'name',
      header: t('list.name'),
      width: proportional(2, { minWidth: 160 }),
      sortKey: 'name',
      renderCell: ({ id, name }) => (
        <Link href={localePath(locale, routes.location(id))}>{name}</Link>
      ),
    },
    {
      key: 'city',
      header: t('list.city'),
      sortKey: 'city',
      renderCell: ({ address }) => <Text>{address.city}</Text>,
    },
    {
      key: 'prepBays',
      header: t('list.prepBays'),
      width: pixel(140),
      align: 'end',
      sortKey: 'prepBays',
      renderCell: ({ prepBays }) => <Text>{format.number(prepBays)}</Text>,
    },
    {
      key: 'updatedAt',
      header: t('list.updatedAt'),
      width: pixel(160),
      sortKey: 'updatedAt',
      renderCell: ({ updatedAt }) => (
        <Timestamp value={updatedAt} format="date" timezoneID={timeZone} />
      ),
    },
    ...(canUpdate || canDelete
      ? [
          {
            key: 'actions',
            header: t('list.actions'),
            isHeaderHidden: true,
            width: pixel(64),
            align: 'end' as const,
            renderCell: (location: Location) => (
              <MoreMenu
                label={t('list.actionsFor', { name: location.name })}
                alignment="end"
                items={actionsOf(location)}
              />
            ),
          },
        ]
      : []),
  ];
}
