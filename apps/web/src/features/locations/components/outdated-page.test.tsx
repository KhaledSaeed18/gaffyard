import { expect, it, onTestFinished, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';
import { createQueryClient } from '@/shared/api/query-client';
import { TestApp } from '@/shared/testing/test-app';
import { LocationsScreen } from './locations-screen';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => undefined }) }));

/** In a file of its own, because no request of this page works after it. */
it('asks for a reload when another tab has a newer version of the app', async () => {
  const client = createQueryClient();
  const screen = await render(
    <TestApp client={client}>
      <LocationsScreen permissions={demoPermissions} />
    </TestApp>,
  );
  await expect.element(screen.getByRole('link', { name: 'Anaheim' })).toBeVisible();
  const newer = indexedDB.open('gy-mock-test', 1000);
  newer.onsuccess = () => newer.result.close();
  await expect.poll(() => newer.readyState).toBe('done');
  onTestFinished(() => {
    indexedDB.deleteDatabase('gy-mock-test');
  });
  await client.invalidateQueries();
  await expect.element(screen.getByText('The list may be out of date')).toBeVisible();
  await expect
    .element(screen.getByText(/^A newer version of this app is open in another tab\./).first())
    .toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Reload the page' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Try again' }).elements()).toEqual([]);
});
