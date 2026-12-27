import type { Location } from '@gaffyard/contracts/location';
import { expectAccessible } from '@gaffyard/ui/test/expect-accessible';
import { Activity, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';
import { createQueryClient } from '@/shared/api/query-client';
import { navigationStarted, pageShown } from '@/shared/lib/visitor-place';
import { setMockBehaviour } from '@/shared/testing/set-mock-behaviour';
import { TestApp } from '@/shared/testing/test-app';
import { toast } from '@/shared/testing/toast';
import { locationMutations, locationQueries } from '../api/location-queries';
import { CreateLocationScreen } from './create-location-screen';
import { EditLocationScreen } from './edit-location-screen';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

beforeEach(() => {
  router.push.mockClear();
  pageShown('/en/admin/locations/new');
});

async function firstLocation(): Promise<Location> {
  const view = { search: 'burbank', openOn: null, sort: 'name', cursor: null } as const;
  const [location] = (await createQueryClient().fetchQuery(locationQueries.list(view))).items;
  if (!location) {
    throw new Error('The seed has no Burbank');
  }
  return location;
}

/** Next.js hides a page that was left in this way, and keeps its state. */
async function renderAsPage(children: ReactNode) {
  const page = (mode: 'visible' | 'hidden') => (
    <TestApp>
      <Activity mode={mode}>{children}</Activity>
    </TestApp>
  );
  const screen = await render(page('visible'));
  return {
    screen,
    leave: () => screen.rerender(page('hidden')),
    comeBack: () => screen.rerender(page('visible')),
  };
}

/** Whether the browser would ask before it closes the page. */
const isLeaveGuarded = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

describe('a new location', () => {
  async function renderForm() {
    const screen = await render(
      <TestApp>
        <CreateLocationScreen permissions={demoPermissions} />
      </TestApp>,
    );
    const fillIn = async (name = 'Riverside') => {
      await screen.getByRole('textbox', { name: 'Name' }).fill(name);
      await screen.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
      await screen.getByRole('textbox', { name: 'City' }).fill('Riverside');
    };
    return { screen, fillIn, submit: screen.getByRole('button', { name: 'Add location' }) };
  }

  it('is saved with what was typed, and its page opens', async () => {
    const { screen, submit } = await renderForm();
    await screen.getByRole('textbox', { name: 'Name' }).fill('Riverside');
    await screen.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
    await screen.getByRole('textbox', { name: 'City' }).fill('Riverside');
    await screen.getByRole('checkbox', { name: 'Open on Friday' }).click();
    await expect
      .element(screen.getByRole('textbox', { name: 'Opens on Friday' }))
      .not.toBeInTheDocument();
    await submit.click();
    await expect.element(toast('Riverside was added.')).toBeVisible();
    expect(router.push).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^\/en\/admin\/locations\/loc_\w+$/),
    );
  });

  it('shows what is missing next to each field, and goes to the first one', async () => {
    const { screen, submit } = await renderForm();
    await expectAccessible(screen.container);
    await submit.click();
    const name = screen.getByRole('textbox', { name: 'Name' });
    await expect.element(name).toHaveAccessibleDescription(/Enter a value\./);
    await expect.element(name).toHaveFocus();
    await expect
      .element(screen.getByRole('textbox', { name: 'City' }))
      .toHaveAccessibleDescription(/Enter a value\./);
    await expectAccessible(screen.container);
    await name.fill('Riverside');
    await expect.element(name).not.toHaveAttribute('aria-invalid', 'true');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('shows an error of the API at its field, and can be sent again', async () => {
    const { screen, submit } = await renderForm();
    const name = screen.getByRole('textbox', { name: 'Name' });
    await name.fill('burbank main');
    await screen.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
    await screen.getByRole('textbox', { name: 'City' }).fill('Riverside');
    await submit.click();
    await expect.element(name).toHaveAccessibleDescription(/This is already in use/);
    await expect.element(name).toHaveFocus();
    await expect.element(name).toHaveValue('burbank main');
    await name.fill('Riverside');
    await submit.click();
    await expect.element(toast('Riverside was added.')).toBeVisible();
  });

  it('keeps everything when the API fails, and can be sent again', async () => {
    const { screen, submit } = await renderForm();
    setMockBehaviour({ failures: { createLocation: 'internal_error' } });
    await screen.getByRole('textbox', { name: 'Name' }).fill('Riverside');
    await screen.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
    await screen.getByRole('textbox', { name: 'City' }).fill('Riverside');
    await submit.click();
    await expect.element(screen.getByText('The location was not saved')).toBeVisible();
    await expect.element(screen.getByText(/Reference: [\w-]{36}/)).toBeVisible();
    const alert = screen.getByRole('alert').filter({ hasText: 'The location was not saved' });
    await expect.element(alert).toBeVisible();
    await expect.poll(() => document.activeElement?.contains(alert.element())).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
    await expectAccessible(screen.container);
    setMockBehaviour({});
    await submit.click();
    await expect.element(toast('Riverside was added.')).toBeVisible();
  });

  it('cannot be sent twice', async () => {
    const { fillIn, submit } = await renderForm();
    setMockBehaviour({ latencyMs: 400 });
    await fillIn();
    const send = vi.spyOn(window, 'fetch');
    const button = submit.element();
    if (button instanceof HTMLElement) {
      // Before React has drawn the button as loading.
      button.click();
      button.click();
    }
    await expect.element(submit).toHaveAttribute('aria-disabled', 'true');
    await submit.click({ force: true });
    await userEvent.keyboard('{Enter}');
    await expect.element(toast('Riverside was added.')).toBeVisible();
    const posts = send.mock.calls.filter(([, init]) => init?.method === 'POST');
    send.mockRestore();
    expect(posts).toHaveLength(1);
    expect(router.push).toHaveBeenCalledOnce();
  });

  it('stays busy after it was saved, until the next page is there', async () => {
    const { screen, fillIn, submit } = await renderForm();
    await fillIn();
    const send = vi.spyOn(window, 'fetch');
    onTestFinished(() => send.mockRestore());
    await submit.click();
    await expect.element(toast('Riverside was added.')).toBeVisible();
    await expect.element(submit).toHaveAttribute('aria-disabled', 'true');
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    await expect.element(cancel).toHaveAttribute('aria-disabled', 'true');
    // By the keys and by an event of the form itself, which no button can stop.
    await screen.getByRole('textbox', { name: 'Name' }).click();
    await userEvent.keyboard('{Enter}');
    submit.element().closest('form')?.requestSubmit();
    cancel.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(submit).toHaveAttribute('aria-disabled', 'true');
    expect(send.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
    expect(router.push).toHaveBeenCalledOnce();
    expect(isLeaveGuarded()).toBe(false);
  });

  it('is not saved any more after it was given up', async () => {
    const { screen, fillIn, submit } = await renderForm();
    await fillIn();
    const send = vi.spyOn(window, 'fetch');
    onTestFinished(() => send.mockRestore());
    await screen.getByRole('button', { name: 'Cancel' }).click();
    await screen.getByRole('button', { name: 'Discard changes' }).click();
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/en/admin/locations');
    await expect.element(submit).toHaveAttribute('aria-disabled', 'true');
    submit.element().closest('form')?.requestSubmit();
    await screen.getByRole('button', { name: 'Cancel' }).click({ force: true });
    expect(send).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledOnce();
  });

  it('leaves a visitor alone whose next page is still loading', async () => {
    const { screen, leave, comeBack } = await renderAsPage(
      <CreateLocationScreen permissions={demoPermissions} />,
    );
    const name = screen.getByRole('textbox', { name: 'Name' });
    await name.fill('Riverside');
    await screen.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
    await screen.getByRole('textbox', { name: 'City' }).fill('Riverside');
    setMockBehaviour({ latencyMs: 600 });
    const submit = screen.getByRole('button', { name: 'Add location' });
    await submit.click();
    navigationStarted('/en/ops');
    await expect.element(toast('Riverside was added.')).toBeVisible();
    expect(router.push).not.toHaveBeenCalled();
    // Until then it is the form that was saved, and nobody can send it again.
    await expect.element(name).toHaveValue('Riverside');
    await expect.element(submit).toHaveAttribute('aria-disabled', 'true');
    await leave();
    await comeBack();
    await expect.element(name).toHaveValue('');
  });

  it('tells a visitor whose next page is still loading that it was not saved', async () => {
    const { fillIn, submit } = await renderForm();
    await fillIn();
    setMockBehaviour({ latencyMs: 600, failures: { createLocation: 'forbidden' } });
    await submit.click();
    navigationStarted('/en/ops');
    await expect.element(toast('The location was not saved')).toBeVisible();
  });

  it('is a new form for a visitor who asks for it again before the next page is there', async () => {
    const { screen, fillIn, submit } = await renderForm();
    await fillIn();
    await submit.click();
    await expect.element(toast('Riverside was added.')).toBeVisible();
    navigationStarted('/en/admin/locations/loc_1');
    navigationStarted('/en/admin/locations/new');
    // Long before the time limit makes the form a new one whatever has happened.
    const name = screen.getByRole('textbox', { name: 'Name' });
    await expect.element(name, { timeout: 2000 }).toHaveValue('');
    await expect.element(submit).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('cannot be given up while it is being saved', async () => {
    const { screen, fillIn, submit } = await renderForm();
    await fillIn();
    setMockBehaviour({ latencyMs: 600 });
    await submit.click();
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    await expect.element(cancel).toHaveAttribute('aria-disabled', 'true');
    cancel.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(toast('Riverside was added.')).toBeVisible();
    expect(screen.getByRole('alertdialog').elements()).toEqual([]);
    expect(router.push).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('/loc_'));
  });

  it('is given up once, and stays busy until the next page is there', async () => {
    const { screen, submit } = await renderForm();
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    await cancel.click();
    await expect.element(cancel).toHaveAttribute('aria-disabled', 'true');
    await expect.element(submit).toHaveAttribute('aria-disabled', 'true');
    cancel.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/en/admin/locations');
  });

  it('leaves a visitor alone who has gone on, and starts anew', async () => {
    const { screen, leave, comeBack } = await renderAsPage(
      <CreateLocationScreen permissions={demoPermissions} />,
    );
    const name = screen.getByRole('textbox', { name: 'Name' });
    await name.fill('Riverside');
    await screen.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
    await screen.getByRole('textbox', { name: 'City' }).fill('Riverside');
    setMockBehaviour({ latencyMs: 600 });
    await screen.getByRole('button', { name: 'Add location' }).click();
    await leave();
    await expect.element(toast('Riverside was added.')).toBeVisible();
    expect(router.push).not.toHaveBeenCalled();
    await comeBack();
    await expect.element(name).toHaveValue('');
    // The next draft is safe again.
    await name.fill('Draft');
    await leave();
    await comeBack();
    await expect.element(name).toHaveValue('Draft');
  });

  it('tells a visitor who has gone on that it was not saved, and keeps the text', async () => {
    const { screen, leave, comeBack } = await renderAsPage(
      <CreateLocationScreen permissions={demoPermissions} />,
    );
    const name = screen.getByRole('textbox', { name: 'Name' });
    await name.fill('Riverside');
    await screen.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
    await screen.getByRole('textbox', { name: 'City' }).fill('Riverside');
    setMockBehaviour({ latencyMs: 600, failures: { createLocation: 'forbidden' } });
    await screen.getByRole('button', { name: 'Add location' }).click();
    await leave();
    await expect.element(toast('The location was not saved')).toBeVisible();
    await comeBack();
    await expect.element(name).toHaveValue('Riverside');
    const alert = screen.getByRole('alert').filter({ hasText: 'The location was not saved' });
    await expect.element(alert).toBeVisible();
  });

  it.each([
    ['the API fails', 'Riverside', 'internal_error', /The location was not saved/],
    ['the name is taken', 'Burbank Main', undefined, /This is already in use/],
  ] as const)('still guards what was typed after %s', async (_case, name, failure, message) => {
    const { screen, fillIn, submit } = await renderForm();
    expect(isLeaveGuarded()).toBe(false);
    if (failure) {
      setMockBehaviour({ failures: { createLocation: failure } });
    }
    await fillIn(name);
    await submit.click();
    await expect.element(screen.getByText(message)).toBeVisible();
    expect(isLeaveGuarded()).toBe(true);
    await screen.getByRole('button', { name: 'Cancel' }).click();
    await expect.element(screen.getByRole('alertdialog')).toBeVisible();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('guards nothing any more when it is saved', async () => {
    const { fillIn, submit } = await renderForm();
    await fillIn();
    expect(isLeaveGuarded()).toBe(true);
    await submit.click();
    await expect.element(toast('Riverside was added.')).toBeVisible();
    expect(isLeaveGuarded()).toBe(false);
  });

  it('asks the API again about a name that it has refused', async () => {
    const { screen, fillIn, submit } = await renderForm();
    const burbank = await firstLocation();
    await fillIn('Burbank Main');
    await submit.click();
    await expect.element(screen.getByText(/This is already in use/)).toBeVisible();
    // Somebody else gives the name up in the meantime.
    const client = createQueryClient();
    await locationMutations.remove().mutationFn?.(burbank, { client, meta: undefined });
    // With Enter, because a click takes the focus off the field, and that alone removes the error.
    await expect.element(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(toast('Burbank Main was added.')).toBeVisible();
  });

  it.each([
    ['', /Enter a value\./],
    ['500', /This number is too big\./],
    ['-1', /This number is too small\./],
  ])('does not replace the number %j by another one', async (text, message) => {
    const { screen, fillIn, submit } = await renderForm();
    await fillIn();
    const prepBays = screen.getByRole('spinbutton', { name: 'Prep bays' });
    await prepBays.fill(text);
    await submit.click();
    await expect.element(prepBays).toHaveAccessibleDescription(message);
    await expect.element(prepBays).toHaveFocus();
    await expect.element(prepBays).toHaveValue(text);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('gets the press on its button when a field shows an error at the same moment', async () => {
    // As high as the page. When it is scrolled, the browser itself keeps the button in its place.
    await page.viewport(400, 2400);
    onTestFinished(() => page.viewport(414, 896));
    const { screen, submit } = await renderForm();
    const prepBays = screen.getByRole('spinbutton', { name: 'Prep bays' });
    await prepBays.fill('many');
    // As long as a hand holds it, so that the page can move in between.
    await submit.click({ delay: 200 });
    await expect.element(prepBays).toHaveAttribute('aria-invalid', 'true');
    // Only a try to send the form says this.
    await expect
      .element(screen.getByRole('textbox', { name: 'Name' }))
      .toHaveAccessibleDescription(/Enter a value\./);
  });

  it('is no form for a visitor who may not add one', async () => {
    const screen = await render(
      <TestApp>
        <CreateLocationScreen permissions={['location.read', 'location.update']} />
      </TestApp>,
    );
    await expect
      .element(screen.getByRole('heading', { level: 1 }))
      .toHaveTextContent('You do not have permission to do this.');
    await expect.element(screen.getByRole('textbox')).not.toBeInTheDocument();
    await expectAccessible(screen.container);
  });

  it.each([
    ['Prep bays', 'many'],
    ['Opens on Monday', 'early'],
  ])('is not sent while the text in %s cannot be read', async (label, text) => {
    const { screen } = await renderForm();
    await screen.getByRole('textbox', { name: 'Name' }).fill('Riverside');
    await screen.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
    await screen.getByRole('textbox', { name: 'City' }).fill('Riverside');
    const field = screen.getByLabelText(label);
    await field.fill(text);
    await userEvent.keyboard('{Enter}');
    await expect.element(field).toHaveAttribute('aria-invalid', 'true');
    // Not from the field any more, whose text is an error now.
    await userEvent.keyboard('{Enter}');
    await expect.element(field).toHaveFocus();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('asks before what was typed is lost', async () => {
    const { screen } = await renderForm();
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    await screen.getByRole('textbox', { name: 'Name' }).fill('Riverside');
    await cancel.click();
    await screen.getByRole('button', { name: 'Keep editing' }).click();
    expect(router.push).not.toHaveBeenCalled();
    await screen.getByRole('textbox', { name: 'Name' }).fill('');
    await cancel.click();
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/en/admin/locations');
  });
});

describe('a change of a location', () => {
  /** The form of a record that somebody else changes in the meantime. The try to save it is refused. */
  async function renderConflict() {
    const location = await firstLocation();
    const client = createQueryClient();
    const screen = await render(
      <TestApp client={client}>
        <EditLocationScreen locationId={location.id} permissions={demoPermissions} />
      </TestApp>,
    );
    const city = screen.getByRole('textbox', { name: 'City' });
    await city.fill('Glendale');
    const { id: _id, tenantId: _tenant, version: _version, ...input } = location;
    const { mutationFn } = locationMutations.update(location);
    await mutationFn?.({ ...input, prepBays: 42 }, { client, meta: undefined });
    await screen.getByRole('button', { name: 'Save changes' }).click();
    await expect.element(screen.getByText(/Someone else changed this record/)).toBeVisible();
    await screen.getByRole('button', { name: 'Load the latest version' }).click();
    const question = screen.getByRole('alertdialog', { name: 'Discard your changes?' });
    await expect.element(question).toBeVisible();
    return { screen, city, question, location };
  }

  it('keeps what was typed until the visitor agrees to lose it', async () => {
    const { question, city } = await renderConflict();
    await question.getByRole('button', { name: 'Keep editing' }).click();
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(city).toHaveValue('Glendale');
  });

  it('keeps what was typed when the latest version does not load', async () => {
    const { question, city } = await renderConflict();
    setMockBehaviour({ failures: { getLocation: 'forbidden' } });
    await question.getByRole('button', { name: 'Load the latest version' }).click();
    await expect.element(toast(/^The latest version did not load\. You do not have/)).toBeVisible();
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(city).toHaveValue('Glendale');
  });

  /** Opened a moment ago, so the answer still counts as current. Then somebody else changes the record. */
  async function renderOutdated() {
    const location = await firstLocation();
    const client = createQueryClient();
    client.setQueryData(locationQueries.detail(location.id).queryKey, location);
    const { id: _id, tenantId: _tenant, version: _version, ...input } = location;
    const { mutationFn } = locationMutations.update(location);
    await mutationFn?.(
      { ...input, name: 'Burbank North', prepBays: 42 },
      { client: createQueryClient(), meta: undefined },
    );
    setMockBehaviour({ latencyMs: 400 });
    const screen = await render(
      <TestApp client={client}>
        <EditLocationScreen locationId={location.id} permissions={demoPermissions} />
      </TestApp>,
    );
    const prepBays = screen.getByRole('spinbutton', { name: 'Prep bays' });
    await expect.element(prepBays).toHaveValue(String(location.prepBays));
    return { client, screen, prepBays, save: screen.getByRole('button', { name: 'Save changes' }) };
  }

  it('starts from the version of now while nothing was typed', async () => {
    const { screen, prepBays, save } = await renderOutdated();
    await expect.element(prepBays).toHaveValue('42');
    await expect
      .element(screen.getByRole('heading', { level: 1 }))
      .toHaveTextContent('Edit Burbank North');
    await prepBays.fill('7');
    await save.click();
    await expect.element(toast('Burbank North was saved.')).toBeVisible();
  });

  it('keeps what was typed before the version of now came', async () => {
    const { client, screen, prepBays, save } = await renderOutdated();
    await prepBays.fill('7');
    // The number is not in the form yet: this input reports it when it loses the focus.
    await expect.poll(() => client.isFetching()).toBe(0);
    await expect.element(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Burbank Main');
    await save.click();
    await expect.element(screen.getByText(/Someone else changed this record/)).toBeVisible();
    await expect.element(prepBays).toHaveValue('7');
  });

  it('is no form for a visitor who may only read', async () => {
    const { id } = await firstLocation();
    const screen = await render(
      <TestApp>
        <EditLocationScreen locationId={id} permissions={['location.read']} />
      </TestApp>,
    );
    await expect
      .element(screen.getByRole('heading', { level: 1 }))
      .toHaveTextContent('You do not have permission to do this.');
    await expect.element(screen.getByRole('textbox')).not.toBeInTheDocument();
  });

  it('corrects a record that is older than the rules', async () => {
    const location = await firstLocation();
    const client = createQueryClient();
    client.setQueryData(locationQueries.detail(location.id).queryKey, {
      ...location,
      name: 'x'.repeat(81),
    });
    const screen = await render(
      <TestApp client={client}>
        <EditLocationScreen locationId={location.id} permissions={demoPermissions} />
      </TestApp>,
    );
    const name = screen.getByRole('textbox', { name: 'Name' });
    await screen.getByRole('button', { name: 'Save changes' }).click();
    await expect.element(name).toHaveAccessibleDescription(/This is too long\./);
    await name.fill('Burbank');
    await screen.getByRole('button', { name: 'Save changes' }).click();
    await expect.element(toast('Burbank was saved.')).toBeVisible();
  });

  it('offers the latest version when somebody else was faster', async () => {
    const { screen, city, question, location } = await renderConflict();
    await question.getByRole('button', { name: 'Load the latest version' }).click();
    await expect.element(screen.getByLabelText('Prep bays')).toHaveValue('42');
    await expect.element(city).toHaveValue('Burbank');
    await city.fill('Glendale');
    await screen.getByRole('button', { name: 'Save changes' }).click();
    await expect.element(toast('Burbank Main was saved.')).toBeVisible();
    expect(router.push).toHaveBeenCalledExactlyOnceWith(`/en/admin/locations/${location.id}`);
  });
});
