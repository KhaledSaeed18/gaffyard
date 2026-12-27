import { expectAccessible } from '@gaffyard/ui/test/expect-accessible';
import { Activity } from 'react';
import { beforeEach, expect, it, onTestFinished, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';
import { createQueryClient } from '@/shared/api/query-client';
import { navigationStarted, pageShown } from '@/shared/lib/visitor-place';
import { setMockBehaviour } from '@/shared/testing/set-mock-behaviour';
import { TestApp } from '@/shared/testing/test-app';
import { toast } from '@/shared/testing/toast';
import { locationQueries } from '../api/location-queries';
import { LocationScreen } from './location-screen';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

beforeEach(() => {
  router.push.mockClear();
  pageShown('/en/admin/locations/loc_1');
});

async function burbank() {
  const view = { search: 'burbank', openOn: null, sort: 'name', cursor: null } as const;
  const [location] = (await createQueryClient().fetchQuery(locationQueries.list(view))).items;
  if (!location) {
    throw new Error('The seed has no Burbank');
  }
  return location;
}

it('shows a location with its times in the zone of the tenant', async () => {
  const { id } = await burbank();
  const screen = await render(
    <TestApp>
      <LocationScreen locationId={id} permissions={demoPermissions} />
    </TestApp>,
  );
  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Burbank Main');
  await expect.element(screen.getByText('8:00 AM to 6:00 PM').first()).toBeVisible();
  await expect.element(screen.getByText('Closed')).toBeVisible();
  // It was changed on February 3, 2026 at 20:00 UTC, which is the next day in Dubai.
  await expect.element(screen.getByText(/Feb 4, 2026.*12:00\sAM/)).toBeVisible();
  await expectAccessible(screen.container);
});

it('waits for the answer when it deletes, then opens the list', async () => {
  const { id } = await burbank();
  const client = createQueryClient();
  const screen = await render(
    <TestApp client={client}>
      <LocationScreen locationId={id} permissions={demoPermissions} />
    </TestApp>,
  );
  await screen.getByRole('button', { name: 'Delete' }).click();
  const send = vi.spyOn(window, 'fetch');
  onTestFinished(() => send.mockRestore());
  await screen.getByRole('button', { name: 'Delete location' }).click();
  await expect.poll(() => router.push.mock.calls).toEqual([['/en/admin/locations']]);
  await expect.element(toast('Burbank Main was deleted.')).toBeVisible();
  // The next page needs a moment. Until then this one shows what it had, and not that it is gone. So the
  // answer is out of date by now, and nobody has asked for a new one.
  const { queryKey } = locationQueries.detail(id);
  expect(client.getQueryState(queryKey)?.isInvalidated).toBe(true);
  expect(send.mock.calls.map(([, init]) => init?.method)).toEqual(['DELETE']);
  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Burbank Main');
});

/** Opens the question on a page that can be left, and confirms it while the API is slow. */
async function deleteSlowly() {
  const { id } = await burbank();
  const page = (mode: 'visible' | 'hidden') => (
    <TestApp>
      <Activity mode={mode}>
        <LocationScreen locationId={id} permissions={demoPermissions} />
      </Activity>
    </TestApp>
  );
  const screen = await render(page('visible'));
  await screen.getByRole('button', { name: 'Delete' }).click();
  setMockBehaviour({ latencyMs: 600 });
  await screen.getByRole('button', { name: 'Delete location' }).click();
  return {
    screen,
    dialog: screen.getByRole('alertdialog'),
    leave: () => screen.rerender(page('hidden')),
    comeBack: () => screen.rerender(page('visible')),
  };
}

it('keeps the question open and busy until the next page is there', async () => {
  const send = vi.spyOn(window, 'fetch');
  onTestFinished(() => send.mockRestore());
  const { dialog, leave } = await deleteSlowly();
  await userEvent.keyboard('{Escape}');
  await dialog.getByRole('button', { name: 'Keep location' }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(toast('Burbank Main was deleted.')).toBeVisible();
  expect(router.push).toHaveBeenCalledOnce();
  // The list is still loading.
  const confirm = dialog.getByRole('button', { name: 'Delete location' });
  await expect.element(confirm).toHaveAttribute('aria-disabled', 'true');
  confirm.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await userEvent.keyboard('{Escape}');
  await expect.element(dialog).toBeVisible();
  await leave();
  await expect.element(dialog).not.toBeInTheDocument();
  expect(send.mock.calls.filter(([, init]) => init?.method === 'DELETE')).toHaveLength(1);
});

it('leaves a visitor alone whose next page is still loading', async () => {
  const { dialog, leave } = await deleteSlowly();
  navigationStarted('/en/admin');
  await expect.element(toast('Burbank Main was deleted.')).toBeVisible();
  await expect.element(dialog).toBeVisible();
  expect(router.push).not.toHaveBeenCalled();
  await leave();
  await expect.element(dialog).not.toBeInTheDocument();
});

it('opens the list when the page that the visitor asked for does not come', async () => {
  pageShown(window.location.pathname);
  const { dialog, leave } = await deleteSlowly();
  navigationStarted('/en/admin');
  await expect.element(toast('Burbank Main was deleted.')).toBeVisible();
  // What Next.js does at the end of every navigation.
  window.history.replaceState(null, '');
  expect(router.push).toHaveBeenCalledExactlyOnceWith('/en/admin/locations');
  await expect.element(dialog).toBeVisible();
  await leave();
  await expect.element(dialog).not.toBeInTheDocument();
});

it('leaves a visitor alone who has gone on before the answer came', async () => {
  const { screen, leave, comeBack } = await deleteSlowly();
  await leave();
  await expect.element(toast('Burbank Main was deleted.')).toBeVisible();
  expect(router.push).not.toHaveBeenCalled();
  // Back on the page, its title goes away with the focus.
  await comeBack();
  const title = screen.getByRole('heading', { level: 1, name: 'Location not found' });
  await expect.element(title).toHaveFocus();
});

it('shows a record that is older than the rules of the form', async () => {
  const location = await burbank();
  const client = createQueryClient();
  const name = 'x'.repeat(81);
  const openingHours = { ...location.openingHours, monday: { opens: 'dawn', closes: '18:00' } };
  client.setQueryData(locationQueries.detail(location.id).queryKey, {
    ...location,
    name,
    openingHours,
  });
  const screen = await render(
    <TestApp client={client}>
      <LocationScreen locationId={location.id} permissions={demoPermissions} />
    </TestApp>,
  );
  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent(name);
  await expect.element(screen.getByText('dawn to 6:00 PM')).toBeVisible();
});

it.each(['loc_unknown', 'something', 'loc_%2F'])('says that %s does not exist', async (id) => {
  const screen = await render(
    <TestApp>
      <LocationScreen locationId={id} permissions={demoPermissions} />
    </TestApp>,
  );
  await expect
    .element(screen.getByRole('heading', { level: 1, name: 'Location not found' }))
    .toBeVisible();
  await expect
    .element(screen.getByRole('link', { name: 'Back to the locations' }))
    .toHaveAttribute('href', '/en/admin/locations');
});

it('shows an error, and loads on a retry', async () => {
  const { id } = await burbank();
  setMockBehaviour({ failures: { getLocation: 'forbidden' } });
  const screen = await render(
    <TestApp>
      <LocationScreen locationId={id} permissions={demoPermissions} />
    </TestApp>,
  );
  await expect.element(screen.getByText('The location did not load')).toBeVisible();
  setMockBehaviour({});
  await screen.getByRole('button', { name: 'Try again' }).click();
  const title = screen.getByRole('heading', { level: 1 });
  await expect.element(title).toHaveTextContent('Burbank Main');
  // The button that had the focus is gone.
  await expect.element(title).toHaveFocus();
});
