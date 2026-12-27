import { type Location, type LocationPage, locationSorts } from '@gaffyard/contracts/location';
import type { Permission } from '@gaffyard/contracts/permission';
import { expectAccessible } from '@gaffyard/ui/test/expect-accessible';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';
import { createQueryClient } from '@/shared/api/query-client';
import { setMockBehaviour } from '@/shared/testing/set-mock-behaviour';
import { TestApp } from '@/shared/testing/test-app';
import { toast } from '@/shared/testing/toast';
import { locationMutations, locationQueries } from '../api/location-queries';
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

/** React may need several frames for a change, and `requestAnimationFrame` is not stopped with the clock. */
async function redrawn() {
  for (let frame = 0; frame < 10; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

type Row = Pick<Location, 'id' | 'version' | 'name'>;

/** From the first page to the last, by name, with the cursor of the page after each. */
async function pagesByName() {
  const client = createQueryClient();
  const pages: LocationPage[] = [];
  let cursor: string | null = null;
  do {
    const view = { search: '', openOn: null, sort: 'name', cursor } as const;
    const page: LocationPage = await client.fetchQuery(locationQueries.list(view));
    pages.push(page);
    cursor = page.nextCursor;
  } while (cursor !== null);
  return pages;
}

const everyLocation = async () => (await pagesByName()).flatMap(({ items }) => items);

/** As another tab does it. This one learns of it with its next request. */
async function deleteElsewhere(rows: readonly Row[]) {
  const context = { client: createQueryClient(), meta: undefined };
  for (const row of rows) {
    await locationMutations.remove().mutationFn?.(row, context);
  }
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
      search: '?search=nowhere&openOn=monday&sort=-city',
    });
    await expect.element(screen.getByRole('heading', { name: 'No locations match' })).toBeVisible();
    setMockBehaviour({ latencyMs: 400 });
    await screen.getByRole('button', { name: 'Clear filters' }).click();
    await expect.element(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    // The old answer is empty, but not for the reason that holds now.
    expect(screen.getByRole('heading', { name: 'No locations yet' }).elements()).toEqual([]);
    await expect.element(count(27)).toBeVisible();
    expect(names()).toHaveLength(10);
    // The order hides nothing, so it stays.
    expect([...urlOf()]).toEqual([['sort', '-city']]);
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

  it('asks for no list that nobody chose when a search starts on a later page', async () => {
    const [first] = await pagesByName();
    const { screen, count } = await renderList({ search: `?trail=${first?.nextCursor}` });
    await expect.element(count(27)).toBeVisible();
    const send = vi.spyOn(window, 'fetch');
    onTestFinished(() => send.mockRestore());
    await screen.getByRole('searchbox', { name: 'Search by name or city' }).fill('los angeles');
    await expect.element(count(6)).toBeVisible();
    const asked = send.mock.calls.map(([url]) => new URL(String(url), location.origin));
    expect(asked.map(({ searchParams }) => searchParams.get('filter[search]'))).toEqual([
      'los angeles',
    ]);
  });

  it('asks once for what is typed in one go, and only after a pause', async () => {
    const { screen, count } = await renderList();
    await expect.element(count(27)).toBeVisible();
    const send = vi.spyOn(window, 'fetch');
    onTestFinished(() => send.mockRestore());
    const searches = () =>
      send.mock.calls.map(([url]) =>
        new URL(String(url), location.origin).searchParams.get('filter[search]'),
      );
    const search = screen.getByRole('searchbox', { name: 'Search by name or city' });
    await search.click();
    // The clock stands still, so a slow computer makes no pause between two letters. Here, only what
    // leaves the clock alone may be used: Vitest moves it on while `fill` or `click` is under way, and
    // each time `expect.poll` tries again.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    for (const letter of 'bur') {
      await userEvent.keyboard(letter);
      await redrawn();
      await vi.advanceTimersByTimeAsync(299);
      await redrawn();
      expect(searches()).toEqual([]);
    }
    await vi.advanceTimersByTimeAsync(1);
    await redrawn();
    expect(searches()).toEqual(['bur']);
  });

  it('keeps the place in the search field while somebody types in the middle', async () => {
    const { screen } = await renderList({ search: '?search=buank' });
    const search = screen.getByRole('searchbox', { name: 'Search by name or city' });
    await expect.element(search).toHaveValue('buank');
    await search.click();
    await userEvent.keyboard('{Home}{ArrowRight}{ArrowRight}rb');
    await expect.element(search).toHaveValue('burbank');
  });

  it.each([',', ',,,'])('takes %s in the address for the first page', async (trail) => {
    const { names, count, screen } = await renderList({ search: `?trail=${trail}` });
    await expect.element(count(27)).toBeVisible();
    expect(names()).toHaveLength(10);
    await expect.element(screen.getByText('1–10 of 27')).toBeVisible();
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

describe('a list that changes while it is open', () => {
  it('goes on by the cursor when rows in front of the page are gone', async () => {
    const [first] = await pagesByName();
    const client = createQueryClient();
    const { screen, names, count } = await renderList({
      client,
      search: `?trail=${first?.nextCursor}`,
    });
    await expect.element(count(27)).toBeVisible();
    await deleteElsewhere(first?.items.slice(1) ?? []);
    await client.invalidateQueries();
    // Ten rows of 18, and more after them. No text says which ones.
    await expect.element(count(27)).not.toBeInTheDocument();
    expect(names()).toHaveLength(10);
    expect(count(18).elements()).toEqual([]);
    const before = names();
    await screen.getByRole('button', { name: /next/i }).click();
    await expect.poll(names).toHaveLength(7);
    expect(names()).not.toContain(before[0]);
  });

  it('shows the page before when the one on show is empty', async () => {
    const [first, second, third] = await pagesByName();
    const client = createQueryClient();
    const { names, count, urlOf } = await renderList({
      client,
      search: `?trail=${first?.nextCursor},${second?.nextCursor}`,
    });
    await expect.poll(names).toHaveLength(7);
    await deleteElsewhere(third?.items ?? []);
    await client.invalidateQueries();
    await expect.element(count(20)).toBeVisible();
    await expect.poll(names).toEqual(second?.items.map(({ name }) => name));
    expect(urlOf().get('trail')).toBe(first?.nextCursor);
  });

  it('goes back to the first page when nothing else is left', async () => {
    const pages = await pagesByName();
    const [first, second] = pages;
    await deleteElsewhere(pages.slice(1).flatMap(({ items }) => items));
    const { names, count, urlOf } = await renderList({
      search: `?trail=${first?.nextCursor},${second?.nextCursor}`,
    });
    await expect.element(count(10)).toBeVisible();
    expect(names()).toHaveLength(10);
    expect(urlOf().has('trail')).toBe(false);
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

  /** Deletes both. Each request waits until the test lets it go. */
  async function deleteTwo() {
    const letGo: (() => void)[] = [];
    const { remove } = locationMutations;
    const held = vi.spyOn(locationMutations, 'remove').mockImplementation(() => {
      const mutation = remove();
      return {
        ...mutation,
        mutationFn: async (...args) => {
          await new Promise<void>((resolve) => letGo.push(resolve));
          return mutation.mutationFn?.(...args);
        },
      };
    });
    onTestFinished(() => held.mockRestore());
    const list = await renderList();
    await expect.element(list.count(27)).toBeVisible();
    for (const name of ['Anaheim', 'Burbank Main']) {
      const dialog = await askToDelete(list, name);
      await dialog.getByRole('button', { name: 'Delete location' }).click();
      await expect.element(rowOf(list, name)).not.toBeInTheDocument();
    }
    await expect.poll(() => letGo).toHaveLength(2);
    const seen = new Set<string>();
    const observer = new MutationObserver(() => {
      for (const name of list.names()) {
        seen.add(name ?? '');
      }
    });
    observer.observe(list.screen.container, { childList: true, subtree: true });
    return { ...list, seen, letFirstGo: () => letGo[0]?.(), letSecondGo: () => letGo[1]?.() };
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
    const list = await deleteTwo();
    list.letFirstGo();
    await expect.element(toast('Anaheim was deleted.')).toBeVisible();
    list.letSecondGo();
    await expect.element(toast('Burbank Main was deleted.')).toBeVisible();
    await expect.element(list.count(25)).toBeVisible();
    // The page is loaded again after the last one, and is full then.
    await expect.poll(() => list.names().length).toBe(10);
    expect(list.seen).not.toContain('Anaheim');
    expect(list.seen).not.toContain('Burbank Main');
  });

  it('brings back the refused row only', async () => {
    const list = await deleteTwo();
    setMockBehaviour({ failures: { deleteLocation: 'version_conflict' } });
    list.letFirstGo();
    await expect.element(rowOf(list, 'Anaheim')).toBeVisible();
    expect(list.names()[0]).toBe('Anaheim');
    await expect.element(list.count(26)).toBeVisible();
    await expect.element(toast(/^Anaheim was not deleted/)).toBeVisible();
    setMockBehaviour({});
    list.letSecondGo();
    await expect.element(toast('Burbank Main was deleted.')).toBeVisible();
    expect(list.seen).not.toContain('Burbank Main');
  });

  it('sends one request for two presses in one moment', async () => {
    const { dialog } = await confirmDeletion('Burbank Main');
    const send = vi.spyOn(window, 'fetch');
    onTestFinished(() => send.mockRestore());
    const button = dialog.getByRole('button', { name: 'Delete location' }).element();
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(toast('Burbank Main was deleted.')).toBeVisible();
    expect(send.mock.calls.filter(([, init]) => init?.method === 'DELETE')).toHaveLength(1);
    expect(toast(/was not deleted/).elements()).toEqual([]);
  });

  it('says that the only location cannot be deleted', async () => {
    const all = await everyLocation();
    await deleteElsewhere(all.filter(({ name }) => name !== 'Burbank Main'));
    const { screen, dialog } = await confirmDeletion('Burbank Main');
    await dialog.getByRole('button', { name: 'Delete location' }).click();
    await expect
      .element(toast('Burbank Main was not deleted. You cannot delete your only location.'))
      .toBeVisible();
    await expect.element(screen.getByRole('link', { name: 'Burbank Main' })).toBeVisible();
  });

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
