import { VStack } from '@astryxdesign/core/Stack';
import { StatusBadge } from '@gaffyard/ui/StatusBadge';

export default function StatusBadgeShowcase() {
  return (
    <VStack gap={2}>
      <StatusBadge variant="success" label="Available" />
      <StatusBadge variant="accent" label="On rent" />
      <StatusBadge variant="warning" label="Due back today" />
      <StatusBadge variant="error" label="Overdue" />
      <StatusBadge variant="neutral" label="Retired" />
    </VStack>
  );
}
