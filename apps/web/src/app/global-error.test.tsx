import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { reportError } from '@/shared/reporting/report-error';
import GlobalError from './global-error';

vi.mock('@/shared/reporting/report-error', () => ({ reportError: vi.fn() }));

it('reports the error, and shows nothing of it', async () => {
  const error = new Error('relation "orders" does not exist');
  const screen = await render(<GlobalError error={error} retry={vi.fn()} />);
  await expect.element(screen.getByRole('heading', { level: 1 })).toBeVisible();
  expect(reportError).toHaveBeenCalledExactlyOnceWith(error);
  expect(document.body.textContent).not.toContain('orders');
});
