import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Money } from '@spike/ui/components/Money';

export default function LocationList() {
  return (
    <Stack gap={4}>
      <Heading level={1}>Locations</Heading>
      <Money value={{ amount: 125000, currency: 'USD' }} />
    </Stack>
  );
}
