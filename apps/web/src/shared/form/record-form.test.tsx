import { Text } from '@astryxdesign/core/Text';
import { renderToString } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { type Locator, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { z } from 'zod';
import { ApiError } from '@/shared/api/api-error';
import { TestApp } from '@/shared/testing/test-app';
import { Form } from './form';
import { RecordForm } from './record-form';
import { useRecordForm } from './use-record-form';

const schema = z.object({ name: z.string().min(1) });
const save = vi.fn<(values: { name: string }) => Promise<string>>();
const onSaved = vi.fn();

beforeEach(() => {
  save.mockReset();
  onSaved.mockReset();
});

function Example() {
  const { form, saving } = useRecordForm({
    defaultValues: { name: '' },
    schema,
    save,
    onSaved,
    errorTitle: 'It was not saved',
  });
  return (
    <form.AppForm>
      <RecordForm saving={saving} title="Example" submitLabel="Save" onCancel={() => undefined}>
        <form.AppField name="name">{(field) => <field.TextField label="Name" />}</form.AppField>
      </RecordForm>
    </form.AppForm>
  );
}

async function renderForm() {
  const screen = await render(
    <TestApp>
      <Example />
    </TestApp>,
  );
  return {
    name: screen.getByRole('textbox', { name: 'Name' }),
    submit: screen.getByRole('button', { name: 'Save' }),
    alert: screen.getByRole('alert').filter({ hasText: 'It was not saved' }),
  };
}

/** On the banner around the text with the role. */
async function expectFocusOn(alert: Locator) {
  await expect.element(alert).toBeVisible();
  await expect
    .poll(() => document.activeElement !== document.body && document.activeElement)
    .toSatisfy((focused) => focused instanceof Element && focused.contains(alert.element()));
}

it.each(['version', ''])(
  'gives the banner the focus for an error at %j, which no field shows, and can be sent again',
  async (path) => {
    save.mockRejectedValueOnce(
      new ApiError('validation_failed', {
        fieldErrors: { [path]: [{ code: 'required', message: 'Missing' }] },
      }),
    );
    save.mockResolvedValueOnce('saved');
    const { name, submit, alert } = await renderForm();
    await name.fill('Riverside');
    await submit.click();
    await expectFocusOn(alert);
    await submit.click();
    await expect.poll(() => onSaved.mock.calls).toEqual([['saved']]);
  },
);

it('forgets what the API said when the next attempt does not get that far', async () => {
  save.mockRejectedValueOnce(new ApiError('forbidden'));
  const { name, submit, alert } = await renderForm();
  await name.fill('Riverside');
  await submit.click();
  await expectFocusOn(alert);
  await name.fill('');
  await submit.click();
  await expect.element(name).toHaveFocus();
  await expect.element(alert).not.toBeInTheDocument();
  expect(save).toHaveBeenCalledOnce();
});

it('sends once for two presses in one moment', async () => {
  save.mockReturnValue(new Promise(() => undefined));
  const { name, submit } = await renderForm();
  await name.fill('Riverside');
  const button = submit.element();
  if (button instanceof HTMLElement) {
    button.click();
    button.click();
  }
  await userEvent.keyboard('{Enter}');
  await expect.element(submit).toHaveAttribute('aria-disabled', 'true');
  expect(save).toHaveBeenCalledOnce();
});

it('comes from the server closed, and never writes its fields into an address', async () => {
  const html = renderToString(
    <Form onSubmit={() => undefined}>
      <Text>Fields</Text>
    </Form>,
  );
  const page = new DOMParser().parseFromString(html, 'text/html');
  const form = page.querySelector('form');
  expect(form?.method).toBe('post');
  expect(form?.getAttribute('aria-busy')).toBe('true');
  expect(form?.querySelector('fieldset')?.disabled).toBe(true);
  // Everything is inside it.
  expect(form?.children).toHaveLength(1);

  const screen = await render(
    <Form onSubmit={() => undefined}>
      <Text>Fields</Text>
    </Form>,
  );
  expect(screen.container.querySelector('fieldset')?.disabled).toBe(false);
});
