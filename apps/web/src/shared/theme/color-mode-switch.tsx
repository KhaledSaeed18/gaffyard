'use client';

import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import type { ColorMode } from '@gaffyard/contracts/tenant';
import { toColorMode } from './color-mode';
import { useColorMode } from './color-mode-provider';

interface ColorModeSwitchProps {
  readonly label: string;
  readonly options: Readonly<Record<ColorMode, string>>;
}

/** Gets its few texts as props, because the message runtime would cost every page more (DEC-39). */
export function ColorModeSwitch({ label, options }: ColorModeSwitchProps) {
  const { mode, setMode } = useColorMode();
  return (
    <RadioList
      label={label}
      orientation="horizontal"
      value={mode}
      onChange={(value) => setMode(toColorMode(value) ?? mode)}
    >
      <RadioListItem value="light" label={options.light} />
      <RadioListItem value="dark" label={options.dark} />
      <RadioListItem value="system" label={options.system} />
    </RadioList>
  );
}
