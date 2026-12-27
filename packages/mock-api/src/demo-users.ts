import type { Locale } from '@gaffyard/contracts/locale';
import {
  type Role,
  roles,
  type UserId,
  type UserKind,
  userIdSchema,
} from '@gaffyard/contracts/session';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { seedIdBody } from './new-id.ts';

export interface DemoUser {
  readonly id: UserId;
  readonly name: string;
  readonly kind: UserKind;
  readonly role: Role;
}

/**
 * The people a visitor of the demo can sign in as, one for each role. The same tenant always gets the
 * same ones, and only its own. The module itself has the names of all tenants, so only the server may
 * load it, and a browser gets the users of its tenant as data (DEC-59).
 */
export function demoUsers({
  id: tenantId,
  defaultLocale,
}: Pick<Tenant, 'id' | 'defaultLocale'>): readonly DemoUser[] {
  const people = [
    ...roles.staff.map((role) => ({ kind: 'staff', role }) as const),
    ...roles.customer.map((role) => ({ kind: 'customer', role }) as const),
  ];
  return people.map((person, index) => ({
    ...person,
    id: userIdSchema.parse(`usr_${seedIdBody(tenantId, firstDay, index)}`),
    name: names[defaultLocale][person.role],
  }));
}

const firstDay = new Date(Date.UTC(2026, 0, 5, 16));

/** In the language the tenant works in, because a name is data and is not translated. Not real people. */
const names: Readonly<Record<Locale, Readonly<Record<Role, string>>>> = {
  en: {
    owner: 'Dana Whitlock',
    rental_agent: 'Marcus Feld',
    warehouse: 'Priya Raman',
    service: 'Tomás Avila',
    finance: 'Helen Brandt',
    account_owner: 'Jordan Pike',
    account_manager: 'Alicia Moreau',
    account_crew: 'Sam Okoro',
    accounts_payable: 'Nina Castell',
  },
  ar: {
    owner: 'ليلى المنصوري',
    rental_agent: 'عمر الحداد',
    warehouse: 'سالم الكعبي',
    service: 'يوسف النجار',
    finance: 'هند الشامسي',
    account_owner: 'خالد المرزوقي',
    account_manager: 'ريم العلي',
    account_crew: 'زياد خوري',
    accounts_payable: 'منى سليمان',
  },
};
