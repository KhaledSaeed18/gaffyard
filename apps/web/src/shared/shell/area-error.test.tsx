import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { reportError } from '@/shared/reporting/report-error';
import { AreaError } from './area-error';
import { ErrorTextsProvider } from './error-texts';

vi.mock('@/shared/reporting/report-error', () => ({ reportError: vi.fn() }));

const texts = {
  title: 'It broke',
  description: 'Nothing is lost.',
  retry: 'Again',
  reference: 'Reference:',
  home: { href: '/en/ops', label: 'Home' },
};
const show = (error: unknown, retry = vi.fn()) =>
  render(
    <ErrorTextsProvider texts={texts}>
      <AreaError error={error} retry={retry} />
    </ErrorTextsProvider>,
  );

it('says what happened, and offers another try and a way out', async () => {
  const retry = vi.fn();
  const screen = await show(new Error('x'), retry);
  await expect.element(screen.getByRole('alert')).toBeVisible();
  await expect.element(screen.getByRole('heading', { level: 1, name: 'It broke' })).toBeVisible();
  await expect
    .element(screen.getByRole('link', { name: 'Home' }))
    .toHaveAttribute('href', '/en/ops');
  await screen.getByRole('button', { name: 'Again' }).click();
  expect(retry).toHaveBeenCalledExactlyOnceWith();
});

it('shows nothing of the error itself', async () => {
  const error = Object.assign(new Error('relation "orders" does not exist'), { digest: '42119' });
  const screen = await show(error);
  await expect.element(screen.getByRole('alert')).toBeVisible();
  const shown = document.body.textContent;
  for (const secret of ['orders', '42119', 'Reference', 'area-error', ' at ']) {
    expect(shown).not.toContain(secret);
  }
});

it('reports the error', async () => {
  const error = new Error('x');
  await show(error);
  expect(reportError).toHaveBeenCalledWith(error);
});

it('shows the id that the API gave, for the support', async () => {
  const screen = await show(Object.assign(new Error('x'), { correlationId: 'req_7' }));
  await expect.element(screen.getByText('Reference: req_7')).toBeVisible();
});
