'use client';

import type { Location } from '@gaffyard/contracts/location';
import { useState } from 'react';

/** The dialog keeps its location while it closes, so that its title does not disappear before it. */
export function useDeleteDialog() {
  const [location, setLocation] = useState<Location | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  return {
    open: (target: Location) => {
      setLocation(target);
      setIsOpen(true);
    },
    dialog: { location, isOpen, onClose: () => setIsOpen(false) },
  };
}
