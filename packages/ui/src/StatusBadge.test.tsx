import { describe, expect, it } from 'vitest';
import { describeAccessibility, renderInTheme } from '../test/render';
import { StatusBadge } from './StatusBadge';

describe('StatusBadge', () => {
  it('says the status once', async () => {
    const screen = await renderInTheme(<StatusBadge variant="error" label="Overdue" />);
    await expect.element(screen.getByText('Overdue')).toBeVisible();
    // The dot has the same name, for the case that it stands alone.
    expect(screen.getByRole('img').elements()).toEqual([]);
  });

  describeAccessibility({
    success: <StatusBadge variant="success" label="Available" />,
    neutral: <StatusBadge variant="neutral" label="Retired" />,
  });
});
