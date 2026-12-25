import { Skeleton } from '@astryxdesign/core/Skeleton';
import { describe, expect, it } from 'vitest';
import { announcements, describeAccessibility, renderInTheme } from '../test/render';
import { LoadingState } from './LoadingState';

describe('LoadingState', () => {
  it('announces what is loading, and withdraws it at the end', async () => {
    const screen = await renderInTheme(<LoadingState label="Loading locations" />);
    await expect.poll(announcements).toContain('Loading locations');
    await screen.rerender(null);
    await expect.poll(announcements).not.toContain('Loading locations');
  });

  it('is marked as busy and has its label in the page', async () => {
    const screen = await renderInTheme(<LoadingState label="Loading locations" />);
    const region = screen.container.querySelector('[aria-busy="true"]');
    expect(region?.textContent).toBe('Loading locations');
  });

  describeAccessibility({
    lines: <LoadingState label="Loading locations" />,
    shape: (
      <LoadingState label="Loading the location">
        <Skeleton width={48} height={48} />
      </LoadingState>
    ),
  });
});
