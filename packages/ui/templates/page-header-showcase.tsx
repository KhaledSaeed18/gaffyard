import { Button } from '@astryxdesign/core/Button';
import { PageHeader } from '@gaffyard/ui/PageHeader';

export default function PageHeaderShowcase() {
  return (
    <PageHeader
      title="Locations"
      description="The places where equipment is stored, picked up and returned."
      actions={
        <>
          <Button label="Export" />
          <Button label="Add location" variant="primary" />
        </>
      }
    />
  );
}
