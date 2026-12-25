import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';

export interface ErrorStateProps {
  /** What did not work: `Locations could not be loaded`. */
  title: string;
  /** What the reader can do about it. */
  description?: string | undefined;
  /** Left out when trying again cannot help, for example without the permission. */
  retry?:
    | {
        readonly label: string;
        readonly onRetry: () => void;
        /** While the next attempt runs. The button then shows it and ignores more clicks. */
        readonly isPending?: boolean | undefined;
      }
    | undefined;
}

/** Stands in for content that failed to load, with a way to try again. Read out as soon as it appears. */
export function ErrorState({ title, description, retry }: ErrorStateProps) {
  return (
    <Banner
      status="error"
      role="alert"
      title={title}
      description={description}
      endContent={
        retry ? (
          <Button
            label={retry.label}
            isLoading={retry.isPending === true}
            onClick={retry.onRetry}
          />
        ) : null
      }
    />
  );
}
