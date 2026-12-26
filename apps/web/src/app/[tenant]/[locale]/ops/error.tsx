'use client';

import { AreaError, type ErrorPageProps } from '@/shared/shell/area-error';

export default function OpsError(props: ErrorPageProps) {
  return <AreaError {...props} />;
}
