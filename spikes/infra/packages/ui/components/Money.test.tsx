import { Button } from '@astryxdesign/core/Button';
import { Stack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { expectAccessible } from '../test/expect-accessible';
import { Money } from './Money';

function PriceForm() {
  const [code, setCode] = useState('');
  return (
    <Theme theme={neutralTheme}>
      <Stack gap={2}>
        <TextInput
          label="Code"
          value={code}
          onChange={setCode}
          {...(code === 'x' && {
            status: { type: 'error' as const, message: 'Use three letters' },
          })}
        />
        <Money value={{ amount: 12345, currency: 'USD' }} locale="en-US" />
        <Button label="Save" isDisabled={code === ''} />
      </Stack>
    </Theme>
  );
}

describe('Money in an Astryx tree', () => {
  it('is found by role, label and text', async () => {
    const screen = await render(<PriceForm />);
    await expect.element(screen.getByText('$123.45')).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await screen.getByLabelText('Code').fill('x');
    await expect
      .element(screen.getByLabelText('Code'))
      .toHaveAccessibleDescription('Use three letters');
    await expect.element(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('has the Astryx styles applied', async () => {
    const screen = await render(<PriceForm />);
    const amount = screen.getByText('$123.45').element();
    expect(getComputedStyle(amount).fontVariantNumeric).toBe('tabular-nums');
  });

  it('has no axe violations', async () => {
    const screen = await render(<PriceForm />);
    await expectAccessible(screen.container);
  });

  it('axe reports a real violation', async () => {
    const screen = await render(<input type="text" />);
    await expect(expectAccessible(screen.container)).rejects.toThrow(/label/);
  });
});
