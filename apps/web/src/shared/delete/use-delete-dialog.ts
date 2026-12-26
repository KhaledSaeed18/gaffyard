import { useState } from 'react';

/** The dialog keeps its record while it closes, so that its title does not disappear before it. */
export function useDeleteDialog<Row>() {
  const [record, setRecord] = useState<Row | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  return {
    open: (target: Row) => {
      setRecord(target);
      setIsOpen(true);
    },
    dialog: { record, isOpen, onClose: () => setIsOpen(false) },
  };
}
