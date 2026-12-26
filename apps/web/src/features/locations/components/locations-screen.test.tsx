import { locationSorts } from '@gaffyard/contracts/location';
import type { Permission } from '@gaffyard/contracts/permission';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';
import { createQueryClient } from '@/shared/api/query-client';
import { expectAccessible } from '@/shared/testing/expect-accessible';
import { setMockBehaviour } from '@/shared/testing/set-mock-behaviour';
import { TestApp } from '@/shared/testing/test-app';
import { toast } from '@/shared/testing/toast';
import { locationQueries } from '../api/location-queries';
import { LocationsScreen } from './locations-screen';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

interface Options {
  search?: string;
  permissions?: readonly Permission[];
  client?: ReturnType<typeof createQueryClient>;
}

async function renderList({ search = '', permissions = demoPermissions, client }: Options = {}) {
  let query = search;
  const screen = await render(
    <TestApp
      search={search}
      onUrlUpdate={({ queryString }) => {
        query = queryString;
      }}
      {...(client && { client })}
    >
      <LocationsScreen permissions={permissions} />
    </TestApp>,
  );
  /** The first column of the rows, from top to bottom. */
  const names = () =>
    screen
      .getByRole('table')
      .getByRole('link')
      .elements()
      .map((link) => link.textContent);
  /** Not in the whole document, where the live region can still have the count of an earlier test. */
  const count = (total: number) => screen.locator.getByText(new RegExp(` of ${total}$`));
  return { screen, names, count, urlOf: () => new URLSearchParams(query) };
}

const emptyPage = { items: [], nextCursor: null, total: 0 };

describe('the states of the list', () => {
  it('shows that it loads, then the first page', async () => {
    setMockBehaviour({ latencyMs: 300 });
    const { screen, names, count } = await renderList();
    await expect.element(screen.getByText('Loading locations')).toBeInTheDocument();
    await expect.element(count(27)).toBeVisible();
    await expect.element(screen.getByText('Loading locations')).not.toBeInTheDocument();
    expect(names()).toHaveLength(10);
    await expectAccessible(screen.container);
  });

  it('says that there are none yet', async () => {
    const client = createQueryClient();
    const view = { search: '', openOn: null, sort: 'name', cursor: null } as const;
    client.setQueryData(locationQueries.list(view).queryKey, emptyPage);
    const { screen } = await renderList({ client });
    await expect.element(screen.getByRole('heading', { name: 'No locations yet' })).toBeVisible();
    await expectAccessible(screen.container);
  });

  it('says that nothing matches, and clears the filters', async () => {
    const { screen, names, urlOf, count } = await renderList({
      search: '?search=nowhere&openOn=monday',
    });
    await expect.element(screen.getByRole('heading', { name: 'No locations match' })).toBeVisible();
    setMockBehaviour({ latencyMs: 400 });
    await screen.getByRole('button', { name: 'Clear filters' }).click();
    await expect.element(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    // The old answer is empty, but not for the reason that holds now.
    expect(screen.getByRole('heading', { name: 'No locations yet' }).elements()).toEqual([]);
    await expect.element(count(27)).toBeVisible();
    expect(names()).toHaveLength(10);
    expect(urlOf().size).toBe(0);
    // The button is gone, so the focus is where the list starts.
    await expect.element(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it('shows an error, and loads on a retry', async () => {
    setMockBehaviour({ failures: { listLocations: 'forbidden' } });
    const { screen, count } = await renderList();
    await expect.element(screen.getByText('The locations did not load')).toBeVisible();
    await expect.element(screen.getByText('You do not have permission to do this.')).toBeVisible();
    await expectAccessible(screen.container);
    setMockBehaviour({});
    await screen.getByRole('button', { name: 'Try again' }).click();
    await expect.element(count(27)).toBeVisible();
  });

  it('keeps the rows when they cannot be refreshed, and says so', async () => {
    const client = createQueryClient();
    const { screen, names, count } = await renderList({ client });
    await expect.element(count(27)).toBeVisible();
    setMockBehaviour({ failures: { listLocations: 'forbidden' } });
    await client.invalidateQueries();
    await expect.element(screen.getByText('The list may be out of date')).toBeVisible();
    expect(names()).toHaveLength(10);
  });

  it('leads away from a page that is gone', async () => {
    const { screen, names, count } = await renderList({ search: '?trail=old' });
    await screen.getByRole('button', { name: 'Go to the first page' }).click();
    await expect.element(count(27)).toBeVisible();
    expect(names()).toHaveLength(10);
  });
});

describe('the view of the list', () => {
  it('is in the URL: search, day and order', async () => {
    const { screen, names, urlOf, count } = await renderList();
    await screen.getByRole('searchbox', { name: 'Search by name or city' }).fill('los angeles');
    await expect.element(count(6)).toBeVisible();
    await expect.poll(() => urlOf().get('search')).toBe('los angeles');

    await screen.getByRole('button', { name: /City/ }).click();
    await expect.poll(() => urlOf().get('sort')).toBe('city');
    await screen.getByRole('button', { name: /City/ }).click();
    await expect.poll(() => urlOf().get('sort')).toBe('-city');
    await screen.getByRole('button', { name: /City/ }).click();
    await expect.poll(() => urlOf().has('sort')).toBe(false);

    await screen.getByRole('combobox', { name: 'Open on' }).click();
    await screen.getByRole('option', { name: 'Sunday' }).click();
    await expect.poll(() => urlOf().get('openOn')).toBe('sunday');
    await expect.element(count(1)).toBeVisible();
    expect(names()).toEqual(['Chatsworth']);
  });

  it('comes from the URL', async () => {
    const { screen, names, count } = await renderList({ search: '?sort=-name&openOn=sunday' });
    await expect.element(count(7)).toBeVisible();
    expect(names()).toEqual(names().toSorted().toReversed());
    await expect
      .element(screen.getByRole('columnheader', { name: /Name/ }))
      .toHaveAttribute('aria-sort', 'descending');
  });

  it('ignores a value that is not in the contract', async () => {
    const { count } = await renderList({ search: '?sort=street&openOn=someday' });
    await expect.element(count(27)).toBeVisible();
    expect(locationSorts).not.toContain('street');
  });

  it('keeps the rows while the next page loads, and does not skip one on a double press', async () => {
    const { screen, names, urlOf, count } = await renderList();
    await expect.element(count(27)).toBeVisible();
    const first = names();
    setMockBehaviour({ latencyMs: 400 });
    const next = screen.getByRole('button', { name: /next/i });
    next.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(next).toHaveAttribute('aria-disabled', 'true');
    next.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(names()).toEqual(first);
    await expect.poll(names).not.toEqual(first);
    expect(urlOf().get('trail')?.split(',')).toHaveLength(1);
  });

  it('has no next page until the list is that of the search', async () => {
    const { screen, names, urlOf, count } = await renderList();
    await expect.element(count(27)).toBeVisible();
    const next = screen.getByRole('button', { name: /next/i });
    await expect.element(next).not.toHaveAttribute('aria-disabled', 'true');
    // The rows, and the cursor with them, are those of the list without a search for a moment.
    await screen.getByRole('searchbox', { name: 'Search by name or city' }).fill('an');
    expect(names()[0]).toBe('Anaheim');
    next.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(next).toHaveAttribute('aria-disabled', 'true');
    await expect.element(count(16)).toBeVisible();
    await expect.element(next).not.toHaveAttribute('aria-disabled', 'true');
    expect(urlOf().has('trail')).toBe(false);
  });

  it('goes to the next page and back, and to the first one with a new order', async () => {
    const { screen, names, urlOf, count } = await renderList();
    await expect.element(count(27)).toBeVisible();
    const first = names();
    const next = screen.getByRole('button', { name: /next/i });
    const previous = screen.getByRole('button', { name: /previous/i });
    await next.click();
    await expect.poll(names).not.toEqual(first);
    expect(urlOf().get('trail')).not.toBeNull();
    await previous.click();
    await expect.poll(names).toEqual(first);
    await next.click();
    await expect.poll(names).not.toEqual(first);
    await screen.getByRole('button', { name: /City/ }).click();
    await expect.poll(() => urlOf().has('trail')).toBe(false);
  });
});

describe('deleting', () => {
  type List = Awaited<ReturnType<typeof renderList>>;

  async function askToDelete({ screen }: List, name: string) {
    await screen.getByRole('button', { name: `Actions for ${name}` }).click();
    await screen.getByRole('menuitem', { name: 'Delete' }).click();
    const dialog = screen.getByRole('alertdialog', { name: `Delete ${name}?` });
    await expect.element(dialog).toBeVisible();
    return dialog;
  }

  async function confirmDeletion(name: string) {
    const list = await renderList();
    return { ...list, dialog: await askToDelete(list, name) };
  }

  const rowOf = ({ screen }: Pick<List, 'screen'>, name: string) =>
    screen.getByRole('link', { name });

  /** Deletes both while the API is slow. Its answer to the first comes long before that to the second. */
  async function deleteTwo(failures: { deleteLocation?: 'version_conflict' }) {
    const list = await renderList();
    const press = async (name: string) => {
      const dialog = await askToDelete(list, name);
      await dialog.getByRole('button', { name: 'Delete location' }).click();
      await expect.element(rowOf(list, name)).not.toBeInTheDocument();
    };
    setMockBehaviour({ latencyMs: 2000, failures });
    await press('Anaheim');
    setMockBehaviour({ latencyMs: 4000 });
    await press('Burbank Main');
    setMockBehaviour({});
    const seen = new Set<string>();
    const observer = new MutationObserver(() => {
      for (const name of list.names()) {
        seen.add(name ?? '');
      }
    });
    observer.observe(list.screen.container, { childList: true, subtree: true });
    return { ...list, seen };
  }

  it('takes the row away before the API has answered', async () => {
    const { screen, dialog, count } = await confirmDeletion('Burbank Main');
    setMockBehaviour({ latencyMs: 1500 });
    await dialog.getByRole('button', { name: 'Delete location' }).click();
    const row = screen.getByRole('link', { name: 'Burbank Main' });
    await expect.element(row, { timeout: 1000 }).not.toBeInTheDocument();
    await expect.element(count(26)).toBeVisible();
    // The menu went with its row.
    await expect.element(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    await expect.element(toast('Burbank Main was deleted.'), { timeout: 5000 }).toBeVisible();
    await expect.element(row).not.toBeInTheDocument();
  });

  it('keeps the second row away while the first deletion is answered', async () => {
    const list = await deleteTwo({});
    await expect.element(toast('Anaheim was deleted.'), { timeout: 5000 }).toBeVisible();
    await expect.element(toast('Burbank Main was deleted.'), { timeout: 5000 }).toBeVisible();
    await expect.element(list.count(25)).toBeVisible();
    // The page is loaded again after the last one, and is full then.
    await expect.poll(() => list.names().length).toBe(10);
    expect(list.seen).not.toContain('Anaheim');
    expect(list.seen).not.toContain('Burbank Main');
  }, 20_000);

  it('brings back the refused row only', async () => {
    const list = await deleteTwo({ deleteLocation: 'version_conflict' });
    await expect.element(rowOf(list, 'Anaheim'), { timeout: 5000 }).toBeVisible();
    expect(list.names()[0]).toBe('Anaheim');
    await expect.element(list.count(26)).toBeVisible();
    await expect.element(toast(/^Anaheim was not deleted/)).toBeVisible();
    await expect.element(toast('Burbank Main was deleted.'), { timeout: 5000 }).toBeVisible();
    expect(list.seen).not.toContain('Burbank Main');
  }, 20_000);

  it('brings the row back when the API refuses, and says why', async () => {
    const { screen, dialog, names, count } = await confirmDeletion('Burbank Main');
    const before = names();
    // The list cannot be loaded again, so the row can only come from what was there before.
    const failures = { deleteLocation: 'version_conflict', listLocations: 'forbidden' } as const;
    setMockBehaviour({ latencyMs: 300, failures });
    await dialog.getByRole('button', { name: 'Delete location' }).click();
    await expect
      .element(screen.getByRole('link', { name: 'Burbank Main' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByText(/^Burbank Main was not deleted\. Someone else changed/))
      .toBeVisible();
    expect(names()).toEqual(before);
    await expect.element(count(27)).toBeVisible();
    await expect.element(screen.getByText('The list may be out of date')).toBeVisible();
    await expect.element(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it('does nothing when it is not confirmed', async () => {
    const { dialog, count } = await confirmDeletion('Burbank Main');
    await userEvent.keyboard('{Escape}');
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(count(27)).toBeVisible();
  });
});

it('offers only what the visitor may do', async () => {
  const { screen, count } = await renderList({ permissions: ['location.read'] });
  await expect.element(count(27)).toBeVisible();
  await expect.element(screen.getByRole('link', { name: 'Add location' })).not.toBeInTheDocument();
  await expect.element(screen.getByRole('button', { name: /^Actions/ })).not.toBeInTheDocument();
});
