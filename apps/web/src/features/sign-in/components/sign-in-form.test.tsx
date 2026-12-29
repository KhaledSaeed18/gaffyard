import { userIdSchema } from '@gaffyard/contracts/session';
import { expectAccessible } from '@gaffyard/ui/test/expect-accessible';
import { afterEach, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { auth } from '@/shared/auth/auth';
import { addressAfterSignIn } from '@/shared/auth/return-to';
import { TestApp } from '@/shared/testing/test-app';
import { SignInForm } from './sign-in-form';

const users = [
  { id: userIdSchema.parse('usr_1'), name: 'Dana', kind: 'staff', role: 'Owner' },
  { id: userIdSchema.parse('usr_2'), name: 'Jordan', kind: 'customer', role: 'Customer' },
] as const;

// The page of the test cannot be left. The end-to-end tests go to the next page.
vi.mock('@/shared/auth/return-to', () => ({ addressAfterSignIn: vi.fn(() => '#next') }));
const signIn = vi.spyOn(auth, 'signIn');

afterEach(() => {
  signIn.mockReset();
  window.location.hash = '';
});

const open = async () => {
  const screen = await render(
    <TestApp>
      <SignInForm
        locale="en"
        users={users}
        texts={{
          title: 'Sign in',
          notice: 'A demo.',
          users: 'Continue as',
          action: 'Go on',
          failed: 'Not signed in',
          failedDescription: 'Allow cookies.',
        }}
      />
    </TestApp>,
  );
  return { screen, button: screen.getByRole('button', { name: 'Go on' }) };
};

it('signs in the first user, or the one that was chosen, and goes to a page of that user', async () => {
  const { screen, button } = await open();
  await expectAccessible(screen.container);
  await expect.element(screen.getByRole('radio', { name: 'Dana' })).toBeChecked();
  await screen.getByRole('radio', { name: 'Jordan' }).click();
  await button.click();
  expect(signIn).toHaveBeenCalledExactlyOnceWith({ userId: 'usr_2' });
  await vi.waitFor(() => expect(window.location.hash).toBe('#next'));
  expect(addressAfterSignIn).toHaveBeenLastCalledWith(window.location.search, 'en', 'customer');
});

it('works with the keyboard alone, and Enter in the choice sends it', async () => {
  const { screen } = await open();
  await userEvent.keyboard('{Tab}{ArrowDown}');
  await expect.element(screen.getByRole('radio', { name: 'Jordan' })).toBeChecked();
  await userEvent.keyboard('{Enter}');
  expect(signIn).toHaveBeenCalledExactlyOnceWith({ userId: 'usr_2' });
});

it('sends it once, however often it is asked to', async () => {
  signIn.mockReturnValue(new Promise(() => undefined));
  const { screen, button } = await open();
  screen.getByRole('radio', { name: 'Dana' }).element().focus();
  await userEvent.keyboard('{Enter}{Enter}');
  await button.click({ force: true });
  expect(signIn).toHaveBeenCalledOnce();
});

it('says that it did not work, each time, and moves the focus there', async () => {
  signIn.mockRejectedValue(new Error('No cookie'));
  const { screen, button } = await open();
  const alert = screen.getByRole('alert');
  for (const _attempt of ['first', 'second']) {
    await button.click();
    await expect.element(alert).toHaveTextContent('Not signed in Allow cookies.');
    // Astryx puts the role on a part of the banner, and the focus is on the whole of it.
    await expect
      .poll(() => document.activeElement)
      .toSatisfy((focused) => focused instanceof Element && focused.contains(alert.element()));
  }
  expect(window.location.hash).toBe('');
});

it('starts another attempt without the message of the one before', async () => {
  signIn.mockRejectedValueOnce(new Error('No cookie'));
  const { screen, button } = await open();
  await button.click();
  await expect.element(screen.getByRole('alert')).toBeVisible();
  const { promise, resolve } = Promise.withResolvers<void>();
  signIn.mockReturnValueOnce(promise);
  await button.click();
  await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
  resolve();
  await vi.waitFor(() => expect(window.location.hash).toBe('#next'));
});

// Not an end-to-end test, because Playwright turns off the cache that keeps a page for Back.
it('can be used again when the browser shows the page that it had kept', async () => {
  const { button } = await open();
  await button.click();
  await vi.waitFor(() => expect(window.location.hash).toBe('#next'));
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
  // React has had the time to show a change, if there was one.
  await new Promise((resolve) => setTimeout(resolve, 200));
  await expect.element(button).toHaveAttribute('aria-busy', 'true');
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  // Well before the ten seconds after which it can be used in any case.
  await expect.element(button, { timeout: 2000 }).not.toHaveAttribute('aria-busy', 'true');
  await button.click();
  expect(signIn).toHaveBeenCalledTimes(2);
});

it('leaves no listener for such a page behind', async () => {
  const add = vi.spyOn(window, 'addEventListener');
  const remove = vi.spyOn(window, 'removeEventListener');
  const listenersOf = (spy: typeof add | typeof remove) =>
    spy.mock.calls.filter(([type]) => type === 'pageshow').map(([, listener]) => listener);
  const { screen } = await open();
  expect(listenersOf(add)).not.toEqual([]);
  await screen.unmount();
  expect(listenersOf(remove)).toEqual(listenersOf(add));
  add.mockRestore();
  remove.mockRestore();
});
