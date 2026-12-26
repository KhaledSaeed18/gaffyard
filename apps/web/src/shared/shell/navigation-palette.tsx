'use client';

import { CommandPalette } from '@astryxdesign/core/CommandPalette';
import { createStaticSource } from '@astryxdesign/core/Typeahead';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import type { NavigationLink } from './areas';

export interface NavigationPaletteProps {
  readonly label: string;
  readonly emptyText: string;
  readonly links: readonly NavigationLink[];
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
}

/** The frame of the command palette: it goes to the pages of the navigation. Actions follow in M7. */
export function NavigationPalette(props: NavigationPaletteProps) {
  const { label, emptyText, links, isOpen, onOpenChange } = props;
  const router = useRouter();
  const items = links.map((link) => ({ id: link.href, label: link.label }));
  return (
    <CommandPalette
      label={label}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      searchSource={createStaticSource(items)}
      emptySearchText={emptyText}
      onValueChange={(href) => {
        onOpenChange(false);
        if (isOwnPath(href)) {
          router.push(href);
        }
      }}
    />
  );
}

/** Next.js checks literal paths only. Those of the navigation come from the route helper (rule A10). */
function isOwnPath(href: string): href is Route {
  return href.startsWith('/') && !href.startsWith('//');
}
