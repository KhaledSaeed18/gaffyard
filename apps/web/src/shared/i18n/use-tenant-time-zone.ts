'use client';

import { useTimeZone } from 'next-intl';

/**
 * For `Timestamp`, whose `timezoneID` is optional: without one it would show the time zone of the
 * visitor and not that of the tenant (rule T8).
 */
export function useTenantTimeZone(): string {
  const timeZone = useTimeZone();
  if (timeZone === undefined) {
    throw new Error('There is no time zone. Is `ClientMessages` above this component?');
  }
  return timeZone;
}
