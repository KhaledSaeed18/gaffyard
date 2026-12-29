import { BreadcrumbItem, Breadcrumbs } from '@astryxdesign/core/Breadcrumbs';
import { expectAccessible } from '@gaffyard/ui/test/expect-accessible';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import type { PagePath } from '@/shared/lib/routes';
import { TestApp } from '@/shared/testing/test-app';
import { AreaBreadcrumbs } from './area-breadcrumbs';
import type { NavigationLink } from './areas';

const current = vi.hoisted(() => ({ page: '' }));
vi.mock('@/shared/lib/use-page-path', () => ({ usePagePath: () => current.page }));

const link = (page: PagePath, label: string): NavigationLink => {
  return { page, href: `/en${page}`, label, leavesArea: false };
};
const links = [link('/admin', 'Overview'), link('/admin/locations', 'Locations')];
const area = { name: 'Back office', href: '/en/admin' };

const pages = {
  'the home page of the area': {
    page: '/admin',
    astryx: <BreadcrumbItem isCurrent>Back office</BreadcrumbItem>,
  },
  'a section': {
    page: '/admin/locations',
    astryx: [
      <BreadcrumbItem key="area" href="/en/admin" isCurrent={false}>
        Back office
      </BreadcrumbItem>,
      <BreadcrumbItem key="section" isCurrent>
        Locations
      </BreadcrumbItem>,
    ],
  },
  'a page below a section': {
    page: '/admin/locations/loc_1',
    astryx: [
      <BreadcrumbItem key="area" href="/en/admin" isCurrent={false}>
        Back office
      </BreadcrumbItem>,
      <BreadcrumbItem key="section" href="/en/admin/locations" isCurrent={false}>
        Locations
      </BreadcrumbItem>,
    ],
  },
  'an unknown page': {
    page: '/admin/nothing',
    astryx: (
      <BreadcrumbItem href="/en/admin" isCurrent={false}>
        Back office
      </BreadcrumbItem>
    ),
  },
};

/** What a screen reader gets of a trail: its elements in order, with what they say of themselves. */
function readingOf(trail: Element) {
  return [...trail.querySelectorAll('ol, li, a, [aria-hidden], [aria-current]')].map((element) => ({
    tag: element.tagName,
    text: element.textContent,
    href: element.getAttribute('href'),
    current: element.getAttribute('aria-current'),
    hidden: element.getAttribute('aria-hidden'),
  }));
}

/**
 * Ours exists only because it is lighter, so nobody should notice the difference (rule U10). That it
 * looks the same is in the pictures of the pages.
 */
it.each(Object.entries(pages))(
  'reads like Breadcrumbs of Astryx on %s',
  async (_, { page, astryx }) => {
    current.page = page;
    const screen = await render(
      <TestApp>
        <AreaBreadcrumbs label="Trail" area={area} links={links} />
        <Breadcrumbs label="Trail">{astryx}</Breadcrumbs>
      </TestApp>,
    );
    const [ours, theirs] = screen.getByRole('navigation', { name: 'Trail' }).elements();
    if (!ours || !theirs) {
      throw new Error('There are not two trails');
    }
    // Astryx has a separator before the first item too, which its CSS hides.
    const [list, item, _hiddenSeparator, ...others] = readingOf(theirs);
    const withoutIt = [list, item].map((entry) => ({ ...entry, text: entry?.text?.slice(1) }));
    expect(readingOf(ours)).toEqual([...withoutIt, ...others]);
    await expectAccessible(ours);
  },
);
