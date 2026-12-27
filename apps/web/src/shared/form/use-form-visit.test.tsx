import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { PageHeader } from '@gaffyard/ui/PageHeader';
import { Activity, useState } from 'react';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { navigationStarted, pageShown } from '@/shared/lib/visitor-place';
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
      <PageHeader title="Add" />
      <TextInput label="Name" value={name} onChange={(value) => setName(value)} />
      <Button label="Save" onClick={onSave} />
    </>
  );
}

/** Long before the time limit makes the form a new one whatever has happened. */
const soon = { timeout: 2000 };

const here = window.location.pathname;
beforeEach(() => pageShown(here));

/** What Next.js does at the end of every navigation. */
const navigationEndedAt = (path: string) => window.history.replaceState(null, '', path);

/** React may need several frames for a change that nothing has pressed or typed. */
async function redrawn() {
  for (let frame = 0; frame < 10; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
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
    title: screen.getByRole('heading', { name: 'Add' }),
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
  await expect.element(name, soon).toHaveValue('');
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

it('goes on when the page that was asked for is this one', async () => {
  const { save, goOn } = await renderPage();
  navigationStarted(here);
  await save.click();
  await expect.poll(() => goOn.mock.calls).toHaveLength(1);
});

it('goes on after a navigation that has ended at another path than it asked for', async () => {
  const { save, goOn } = await renderPage();
  navigationStarted('/en/ops');
  pageShown('/en/sign-in');
  await save.click();
  await expect.poll(() => goOn.mock.calls).toHaveLength(1);
});

it('waits for its next page, whatever is written into the history after an earlier navigation', async () => {
  const { name, save, goOn } = await renderPage();
  navigationStarted('/en/ops');
  pageShown(here);
  await name.fill('Saved');
  await save.click();
  await expect.poll(() => goOn.mock.calls).toHaveLength(1);
  navigationEndedAt(here);
  await redrawn();
  expect(name.element()).toHaveValue('Saved');
});

describe('a visitor who asked for another page that does not come', () => {
  const saveWhileLeaving = async () => {
    const page = await renderPage();
    await page.name.fill('Saved');
    navigationStarted('/en/ops');
    // Not `click`: Vitest moves a stopped clock on by 50 ms for every 50 ms that it is under way.
    page.save.element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.name).toHaveValue('Saved');
    expect(page.goOn).not.toHaveBeenCalled();
    return page;
  };

  it('goes on once when they are sent back to the page they are on', async () => {
    const { goOn } = await saveWhileLeaving();
    navigationEndedAt(here);
    expect(goOn).toHaveBeenCalledOnce();
  });

  it('gets a new form when the page that comes after it does not come either', async () => {
    const { name, title, goOn } = await saveWhileLeaving();
    goOn.mockImplementation(() => navigationStarted('/en/admin/locations/loc_1'));
    navigationEndedAt(here);
    navigationEndedAt(here);
    await expect.element(name, soon).toHaveValue('');
    await expect.element(title).toHaveFocus();
    expect(goOn).toHaveBeenCalledOnce();
  });

  it('waits while the address is that of the next page and the page is not', async () => {
    onTestFinished(() => navigationEndedAt(here));
    const { goOn } = await saveWhileLeaving();
    navigationEndedAt('/en/ops');
    expect(goOn).not.toHaveBeenCalled();
  });

  it.each([
    ['goes on when the browser has asked and they stay', true, 1],
    ['waits when the browser leaves without a question', false, 0],
  ])('%s', async (_name, isAsked, calls) => {
    const { goOn } = await saveWhileLeaving();
    const event = new Event('beforeunload', { cancelable: true });
    if (isAsked) {
      window.addEventListener('beforeunload', (question) => question.preventDefault(), {
        once: true,
      });
    }
    window.dispatchEvent(event);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(goOn).toHaveBeenCalledTimes(calls);
  });

  it('gets a new form after ten seconds, also in a browser that does not say when it ends', async () => {
    vi.stubGlobal('navigation', undefined);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    onTestFinished(() => {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    });
    const { name, title, goOn } = await saveWhileLeaving();
    // Not `expect.element`, which moves the clock on as well each time it tries again.
    vi.advanceTimersByTime(9999);
    await redrawn();
    expect(name.element()).toHaveValue('Saved');
    vi.advanceTimersByTime(1);
    await redrawn();
    expect(name.element()).toHaveValue('');
    expect(title.element()).toHaveFocus();
    expect(goOn).not.toHaveBeenCalled();
  });
});
