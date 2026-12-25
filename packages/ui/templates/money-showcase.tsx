import { VStack } from '@astryxdesign/core/Stack';
import { Money } from '@gaffyard/ui/Money';

export default function MoneyShowcase() {
  return (
    <VStack gap={2}>
      <Money value={{ amount: 48_500, currency: 'USD' }} locale="en-US" type="large" />
      <Money value={{ amount: 1_250_000, currency: 'EGP' }} locale="ar-EG" />
      <Money value={{ amount: 12_345, currency: 'KWD' }} locale="en" />
    </VStack>
  );
}
