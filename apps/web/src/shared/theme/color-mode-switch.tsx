'use client';

import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { toColorMode } from './color-mode';
import { useColorMode } from './color-mode-provider';

export function ColorModeSwitch() {
  const { mode, setMode } = useColorMode();
  return (
    <RadioList
      label="Color mode"
      orientation="horizontal"
      value={mode}
      onChange={(value) => setMode(toColorMode(value) ?? mode)}
    >
      <RadioListItem value="light" label="Light" />
      <RadioListItem value="dark" label="Dark" />
      <RadioListItem value="system" label="System" />
    </RadioList>
  );
}
