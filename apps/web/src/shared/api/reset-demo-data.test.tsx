import { tenantIdSchema } from '@gaffyard/contracts/tenant';
import { expectAccessible } from '@gaffyard/ui/test/expect-accessible';
import { expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { TestApp } from '@/shared/testing/test-app';
import { toast } from '@/shared/testing/toast';
import { ResetDemoData } from './reset-demo-data';

async function openDialog() {
  const screen = await render(
    <TestApp>
      <ResetDemoData
        tenant={{ id: tenantIdSchema.parse('ten_test'), slug: 'test', defaultLocale: 'en' }}
        texts={{
          action: 'Reset',
          title: 'Reset the data?',
          description: 'Your changes are lost.',
          cancel: 'Keep',
          done: 'It was reset.',
          failed: 'It was not reset.',
        }}
      />
    </TestApp>,
  );
  const button = screen.getByRole('button', { name: 'Reset' });
  await button.click();
  const dialog = screen.getByRole('alertdialog');
  await expect.element(dialog).toBeVisible();
  return { screen, button, dialog };
}

it('asks first, and gives the focus back when the answer is no', async () => {
  const { button, dialog, screen } = await openDialog();
  await expectAccessible(screen.container);
  await userEvent.keyboard('{Escape}');
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
  expect(toast('It was reset.').elements()).toEqual([]);
});

it('says that the data was reset', async () => {
  const { dialog } = await openDialog();
  await dialog.getByRole('button', { name: 'Reset' }).click();
  await expect.element(toast('It was reset.')).toBeVisible();
  await expect.element(dialog).not.toBeInTheDocument();
});

it('says when it did not work', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const transaction = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(() => {
    throw new DOMException('Refused', 'InvalidStateError');
  });
  const { dialog } = await openDialog();
  await dialog.getByRole('button', { name: 'Reset' }).click();
  await expect.element(toast('It was not reset.')).toBeVisible();
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
  transaction.mockRestore();
});
