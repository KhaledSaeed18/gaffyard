import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { describeAccessibility, renderInTheme } from '../test/render';
import { ErrorState } from './ErrorState';

const title = 'Locations could not be loaded';

describe('ErrorState', () => {
  it('is an alert with its title and description', async () => {
    const screen = await renderInTheme(<ErrorState title={title} description="Try again." />);
    const alert = screen.getByRole('alert').filter({ hasText: title });
    await expect.element(alert).toHaveTextContent(`${title} Try again.`);
    expect(screen.getByRole('button').elements()).toEqual([]);
  });

  it('tries again by keyboard, once for each attempt, and keeps the focus', async () => {
    const onRetry = vi.fn();
    const error = (isPending: boolean) => (
      <ErrorState title={title} retry={{ label: 'Try again', onRetry, isPending }} />
    );
    const screen = await renderInTheme(error(false));
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(onRetry).toHaveBeenCalledTimes(1);

    await screen.rerender(error(true));
    const button = screen.getByRole('button').element();
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute('aria-busy')).toBe('true');
    await userEvent.keyboard('{Enter}');
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  describeAccessibility({
    'with a retry': <ErrorState title={title} retry={{ label: 'Try again', onRetry: vi.fn() }} />,
    pending: (
      <ErrorState title={title} retry={{ label: 'Try again', onRetry: vi.fn(), isPending: true }} />
    ),
    final: <ErrorState title={title} description="Ask an administrator for access." />,
  });
});
