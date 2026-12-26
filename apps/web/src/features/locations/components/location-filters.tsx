'use client';

import { Selector } from '@astryxdesign/core/Selector';
import { HStack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import { type Weekday, weekdaySchema } from '@gaffyard/contracts/opening-hours';
import { useTranslations } from 'next-intl';

export interface LocationFiltersValue {
  readonly search: string;
  readonly openOn: Weekday | null;
  readonly onSearchChange: (search: string) => void;
  readonly onOpenOnChange: (day: Weekday | null) => void;
}

/**
 * Side by side where there is room for both, below each other on a phone. Null for `filters` as long as
 * the address is not known: nobody can use them then, and a text that was typed would be lost.
 */
export function LocationFilters({ filters }: { readonly filters: LocationFiltersValue | null }) {
  const t = useTranslations('locations');
  return (
    <HStack gap={3} wrap="wrap" vAlign="end" role="search" aria-busy={filters === null}>
      <TextInput
        type="search"
        label={t('list.search')}
        startIcon="search"
        hasClear
        isDisabled={filters === null}
        value={filters?.search ?? ''}
        onChange={(value) => filters?.onSearchChange(value)}
      />
      <Selector
        label={t('list.openOn')}
        placeholder={t('list.anyDay')}
        hasClear
        options={weekdaySchema.options.map((day) => ({ value: day, label: t(`days.${day}`) }))}
        isDisabled={filters === null}
        value={filters?.openOn ?? null}
        onChange={(value) => filters?.onOpenOnChange(weekdaySchema.safeParse(value).data ?? null)}
      />
    </HStack>
  );
}
