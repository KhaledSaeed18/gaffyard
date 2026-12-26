import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Activity, useState } from 'react';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { TestApp } from '@/shared/testing/test-app';
import { useFormVisit } from './use-form-visit';

interface FormProps {
  /** What the API has not answered yet. */
  readonly answer: Promise<void>;
  readonly goOn: () => void;
}

function Form({ answer, goOn }: FormProps) {
  const visit = useFormVisit();
  return <Fields key={visit.key} onSave={() => answer.then(() => visit.finish(goOn))} />;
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
async function renderPage({ answer = Promise.resolve() } = {}) {
  const goOn = vi.fn();
  const page = (mode: 'visible' | 'hidden') => (
    <TestApp>
      <Activity mode={mode}>
        <Form answer={answer} goOn={goOn} />
      </Activity>
    </TestApp>
  );
  const screen = await render(page('visible'));
  return {
    goOn,
    name: screen.getByRole('textbox', { name: 'Name' }),
    save: screen.getByRole('button', { name: 'Save' }),
    leave: () => screen.rerender(page('hidden')),
    comeBack: () => screen.rerender(page('visible')),
  };
}

it('keeps a draft while the page is away', async () => {
  const { name, leave, comeBack } = await renderPage();
  await name.fill('Draft');
  await leave();
  await comeBack();
  await expect.element(name).toHaveValue('Draft');
});

it('is a new form after it was saved, once the page was left', async () => {
  const { name, save, goOn, leave, comeBack } = await renderPage();
  await name.fill('Saved');
  await save.click();
  await expect.poll(() => goOn.mock.calls).toHaveLength(1);
  await expect.element(name).toHaveValue('Saved');
  await leave();
  await comeBack();
  await expect.element(name).toHaveValue('');
});

it('opens nothing for a visitor who has left before the answer, and is new at once', async () => {
  const { promise, resolve } = Promise.withResolvers<void>();
  const { name, save, goOn, leave, comeBack } = await renderPage({ answer: promise });
  await name.fill('Saved');
  await save.click();
  await leave();
  resolve();
  await comeBack();
  await expect.element(name).toHaveValue('');
  expect(goOn).not.toHaveBeenCalled();
  // What is typed from here on is a draft again.
  await name.fill('Next');
  await leave();
  await comeBack();
  await expect.element(name).toHaveValue('Next');
});
