'use client';

import { Button } from '@astryxdesign/core/Button';
import { useHotkeys } from '@astryxdesign/core/hooks';
import { Icon } from '@astryxdesign/core/Icon';
import { type ComponentType, useState } from 'react';
import type { NavigationLink } from './areas';
import type { NavigationPaletteProps } from './navigation-palette';

interface CommandMenuProps {
  readonly label: string;
  readonly emptyText: string;
  readonly links: readonly NavigationLink[];
}

/**
 * The button and the shortcut of the command palette, which is loaded when it is opened first (rule
 * P4). Not with `lazy`, which throws when the script cannot be loaded and would take the page with it.
 * Here the button becomes free again, and the next press tries once more.
 */
export function CommandMenu({ label, emptyText, links }: CommandMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [Palette, setPalette] = useState<ComponentType<NavigationPaletteProps> | null>(null);
  const open = () => {
    setIsOpen(true);
    if (!Palette) {
      import('./navigation-palette').then(
        ({ NavigationPalette }) => setPalette(() => NavigationPalette),
        () => setIsOpen(false),
      );
    }
  };
  useHotkeys([
    { keys: 'meta+k', onPress: open, allowInInputs: true },
    { keys: 'ctrl+k', onPress: open, allowInInputs: true },
  ]);
  return (
    <>
      <Button
        label={label}
        variant="ghost"
        size="sm"
        icon={<Icon icon="search" size="sm" />}
        isLoading={isOpen && !Palette}
        onClick={open}
      />
      {Palette && (
        <Palette
          label={label}
          emptyText={emptyText}
          links={links}
          isOpen={isOpen}
          onOpenChange={setIsOpen}
        />
      )}
    </>
  );
}
