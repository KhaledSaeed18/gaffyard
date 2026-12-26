'use client';

import { Selector } from '@astryxdesign/core/Selector';
import { HStack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import { type Weekday, weekdaySchema } from '@gaffyard/contracts/opening-hours';
import { useTranslations } from 'next-intl';

interface LocationFiltersProps {
  readonly search: string;
  readonly openOn: Weekday | null;
  readonly onSearchChange: (search: string) => void;
  readonly onOpenOnChange: (day: Weekday | null) => void;
}

/** Side by side where there is room for both, below each other on a phone. */
export function LocationFilters({
  search,
  openOn,
  onSearchChange,
  onOpenOnChange,
}: LocationFiltersProps) {
  const t = useTranslations('locations');
  return (
    <HStack gap={3} wrap="wrap" vAlign="end" role="search">
      <TextInput
        type="search"
        label={t('list.search')}
        startIcon="search"
        hasClear
        value={search}
        onChange={(value) => onSearchChange(value)}
      />
      <Selector
        label={t('list.openOn')}
        placeholder={t('list.anyDay')}
        hasClear
        options={weekdaySchema.options.map((day) => ({ value: day, label: t(`days.${day}`) }))}
        value={openOn}
        onChange={(value) => onOpenOnChange(weekdaySchema.safeParse(value).data ?? null)}
      />
    </HStack>
  );
}
