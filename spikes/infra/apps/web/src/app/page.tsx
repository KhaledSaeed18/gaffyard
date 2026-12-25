import { Heading } from '@astryxdesign/core/Heading';
import { Section } from '@astryxdesign/core/Section';
import { Suspense } from 'react';
import { LocationsScreen, LocationsSkeleton } from '@/features/locations';
import { ResetMockButton } from '@/shared/lib/reset-mock-button';

export default function Page() {
  return (
    <Section>
      <Heading level={1}>Locations</Heading>
      <ResetMockButton />
      <Suspense fallback={<LocationsSkeleton />}>
        <LocationsScreen />
      </Suspense>
    </Section>
  );
}
