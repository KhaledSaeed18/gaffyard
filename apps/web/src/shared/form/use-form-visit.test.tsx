import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Activity, useState } from 'react';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { TestApp } from '@/shared/testing/test-app';
import { useFormVisit } from './use-form-visit';

function Form() {
  const visit = useFormVisit();
  return <Fields key={visit.key} onSave={visit.finish} />;
}

function Fields({ onSave }: { readonly onSave: () => void }) {
  const [name, setName] = useState('');
  return (
    <>
      <TextInput label="Name" value={name} onChange={(value) => setName(value)} />
      <Button label="Save" onClick={onSave} />
    </>
  );
}

/** Next.js hides a page that was left in this way, and keeps its state. */
const page = (mode: 'visible' | 'hidden') => (
  <TestApp>
    <Activity mode={mode}>
      <Form />
    </Activity>
  </TestApp>
);

it('keeps a draft while the page is away', async () => {
  const screen = await render(page('visible'));
  await screen.getByRole('textbox', { name: 'Name' }).fill('Draft');
  await screen.rerender(page('hidden'));
  await screen.rerender(page('visible'));
  await expect.element(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Draft');
});

it('is a new form after it was saved, once the page was left', async () => {
  const screen = await render(page('visible'));
  await screen.getByRole('textbox', { name: 'Name' }).fill('Saved');
  await screen.getByRole('button', { name: 'Save' }).click();
  await expect.element(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Saved');
  await screen.rerender(page('hidden'));
  await screen.rerender(page('visible'));
  await expect.element(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('');
});
