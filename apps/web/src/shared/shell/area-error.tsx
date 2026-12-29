'use client';

import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Link } from '@astryxdesign/core/Link';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useEffect } from 'react';
import { reportError } from '@/shared/reporting/report-error';
import { correlationIdOf } from './correlation-id';
import { useErrorTexts } from './error-texts';

/** What Next.js gives an `error.tsx`. */
export interface ErrorPageProps {
  readonly error: unknown;
  readonly retry: () => void;
}

interface AreaErrorProps extends ErrorPageProps {
  /** For a narrow frame: the button and the link are below each other. */
  readonly isCompact?: boolean;
}

/** In place of a page that failed. The shell around it stays, so every other page is in reach. */
export function AreaError({ error, retry, isCompact = false }: AreaErrorProps) {
  const texts = useErrorTexts();
  const correlationId = correlationIdOf(error);
  useEffect(() => reportError(error), [error]);
  return (
    <VStack gap={4} hAlign="center" role="alert">
      <EmptyState
        title={texts.title}
        description={texts.description}
        headingLevel={1}
        isCompact={isCompact}
        actions={
          <>
            <Button label={texts.retry} variant="primary" onClick={() => retry()} />
            <Link href={texts.home.href}>{texts.home.label}</Link>
          </>
        }
      />
      {correlationId && (
        <Text type="supporting">
          {texts.reference} <bdi>{correlationId}</bdi>
        </Text>
      )}
    </VStack>
  );
}
