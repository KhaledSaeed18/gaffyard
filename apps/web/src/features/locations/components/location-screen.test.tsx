import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';
import { createQueryClient } from '@/shared/api/query-client';
import { expectAccessible } from '@/shared/testing/expect-accessible';
import { setMockBehaviour } from '@/shared/testing/set-mock-behaviour';
import { TestApp } from '@/shared/testing/test-app';
import { toast } from '@/shared/testing/toast';
import { locationQueries } from '../api/location-queries';
import { LocationScreen } from './location-screen';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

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
  const screen = await render(
    <TestApp>
      <LocationScreen locationId={id} permissions={demoPermissions} />
    </TestApp>,
  );
  await screen.getByRole('button', { name: 'Delete' }).click();
  await screen.getByRole('button', { name: 'Delete location' }).click();
  await expect.poll(() => router.push.mock.calls).toEqual([['/en/admin/locations']]);
  // The next page needs a moment. Until then this one shows what it had, and not that it is gone.
  await expect.element(toast('Burbank Main was deleted.')).toBeVisible();
  await new Promise((resolve) => setTimeout(resolve, 500));
  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Burbank Main');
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
