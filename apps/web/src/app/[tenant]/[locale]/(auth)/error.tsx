'use client';

import { AreaError, type ErrorPageProps } from '@/shared/shell/area-error';

export default function AuthError(props: ErrorPageProps) {
  return <AreaError {...props} isCompact />;
}
