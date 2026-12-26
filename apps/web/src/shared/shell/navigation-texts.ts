import type { Locale } from '@gaffyard/contracts/locale';
import { getTranslations } from 'next-intl/server';
import { localePath } from '@/shared/lib/routes';
import { type Area, areaOf, type NavigationLink, navigation, otherAreas } from './areas';

/** The navigation of an area, and what it shows of other areas, with texts for client components. */
export async function navigationLinks(area: Area, locale: Locale): Promise<NavigationLink[]> {
  const t = await getTranslations('navigation');
  return [...navigation[area], ...otherAreas[area]].map(({ id, page }) => ({
    page,
    href: localePath(locale, page),
    label: t(id),
    leavesArea: areaOf(page) !== area,
  }));
}
