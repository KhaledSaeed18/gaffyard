import type { Permission } from '@gaffyard/contracts/permission';

/**
 * Whether the session may do something, to shape the page only. The API is the authority and checks it
 * again (doc 03, section 7).
 */
export function can(permissions: readonly Permission[], permission: Permission): boolean {
  return permissions.includes(permission);
}
