import { Skeleton } from '@astryxdesign/core/Skeleton';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { LoadingState } from '@gaffyard/ui/LoadingState';

export default function LoadingStateShowcase() {
  return (
    <VStack gap={6}>
      <LoadingState label="Loading the opening hours" />
      <LoadingState label="Loading the location">
        <HStack gap={3} vAlign="center">
          <StackItem>
            <Skeleton width={48} height={48} radius="rounded" index={0} />
          </StackItem>
          <VStack gap={2} width="100%">
            <Skeleton height="1lh" width="50%" index={1} />
            <Skeleton height="1lh" width="70%" index={2} />
          </VStack>
        </HStack>
      </LoadingState>
    </VStack>
  );
}
