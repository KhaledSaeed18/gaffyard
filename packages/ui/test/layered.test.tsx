import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { Layered } from './layered';

it('puts the styles of the project on top of the Astryx styles', async () => {
  const screen = await render(
    <Theme theme={neutralTheme}>
      <Layered />
    </Theme>,
  );
  const element = screen.getByText('layered').element();
  const { fontSize, lineHeight } = getComputedStyle(element);
  expect(lineHeight).toBe(fontSize);
  expect(element.className).toMatch(/(?:^| )gy\w+/);
});
