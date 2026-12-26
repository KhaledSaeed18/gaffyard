'use client';

import { Selector } from '@astryxdesign/core/Selector';
import { HStack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import { type Weekday, weekdaySchema } from '@gaffyard/contracts/opening-hours';
import { useTranslations } from 'next-intl';

interface LocationFiltersProps {
  /** As long as the address is not known. */
  readonly isDisabled: boolean;
  readonly search: string;
  readonly openOn: Weekday | null;
  readonly onSearchChange: (search: string) => void;
  readonly onOpenOnChange: (day: Weekday | null) => void;
}

/**
 * Side by side where there is room for both, below each other on a phone. Without a width, a field is as
 * wide as its font makes it. Then the font of the tenant, which comes late, could move the second field
 * to another line, and the table with it.
 */
export function LocationFilters({
  isDisabled,
  search,
  openOn,
  onSearchChange,
  onOpenOnChange,
}: LocationFiltersProps) {
  const t = useTranslations('locations');
  return (
    <HStack gap={3} wrap="wrap" vAlign="end" role="search" aria-busy={isDisabled}>
      <TextInput
        type="search"
        label={t('list.search')}
        startIcon="search"
        hasClear
        width={240}
        isDisabled={isDisabled}
        value={search}
        onChange={onSearchChange}
      />
      <Selector
        label={t('list.openOn')}
        placeholder={t('list.anyDay')}
        hasClear
        width={160}
        options={weekdaySchema.options.map((day) => ({ value: day, label: t(`days.${day}`) }))}
        isDisabled={isDisabled}
        value={openOn}
        onChange={(value) => onOpenOnChange(weekdaySchema.safeParse(value).data ?? null)}
      />
    </HStack>
  );
}
