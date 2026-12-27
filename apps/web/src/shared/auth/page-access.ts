import type { UserKind } from '@gaffyard/contracts/session';
import { type PagePath, routes } from '@/shared/lib/routes';
import type { Area } from '@/shared/shell/areas';

const kindOfArea = {
  account: 'customer',
  ops: 'staff',
  admin: 'staff',
} as const satisfies Record<Exclude<Area, 'storefront'>, UserKind>;

/** Whether an area is one of the private ones of somebody. The public pages belong to nobody. */
export function isAreaOf(kind: UserKind, area: Area): boolean {
  return area !== 'storefront' && kindOfArea[area] === kind;
}

/** Where somebody starts who has asked for no page. */
export const startPages = {
  customer: routes.account,
  staff: routes.admin,
} as const satisfies Record<UserKind, PagePath>;
