import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { describe, expect, it } from 'vitest';
import { announcements, describeAccessibility, renderInTheme } from '../test/render';
import { LoadingState } from './LoadingState';

describe('LoadingState', () => {
  it('announces what is loading', async () => {
    await renderInTheme(<LoadingState label="Loading locations" />);
    await expect.poll(announcements).toContain('Loading locations');
  });

  it('leaves what other components announce alone when it goes away', async () => {
    const empty = <EmptyState key="empty" title="No locations yet" headingLevel={2} />;
    const screen = await renderInTheme([
      <LoadingState key="loading" label="Loading locations" />,
      empty,
    ]);
    await expect.poll(announcements).toContain('No locations yet');
    await screen.rerender([empty]);
    // A message, also an empty one, is written in the next frame.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(announcements()).toContain('No locations yet');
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
