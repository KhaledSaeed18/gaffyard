import { EmptyState } from '@astryxdesign/core/EmptyState';
import { getTranslations } from 'next-intl/server';
import type { Area } from './areas';

/** The home page of an area until its first screens exist. */
export async function AreaOverview({ area }: { readonly area: Exclude<Area, 'storefront'> }) {
  const t = await getTranslations('areas');
  return <EmptyState title={t(`${area}.name`)} description={t(`${area}.empty`)} headingLevel={1} />;
}
