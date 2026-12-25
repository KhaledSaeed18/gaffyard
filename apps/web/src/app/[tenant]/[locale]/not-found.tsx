import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';

export default function NotFound() {
  return (
    <Layout
      content={
        <LayoutContent role="main">
          <EmptyState
            title="Page not found"
            description="Check the address, or start again from the home page."
            headingLevel={1}
          />
        </LayoutContent>
      }
    />
  );
}
