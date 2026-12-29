import { roles } from '@gaffyard/contracts/session';
import { describe, expect, it } from 'vitest';
import { demoUsers } from './demo-users.ts';
import { tenants } from './tenants.ts';

describe.each(tenants)('the demo users of $name', (tenant) => {
  const users = demoUsers(tenant);

  it('are one for each role, of the kind that the role belongs to', () => {
    const ofKind = (kind: string) =>
      users.filter((user) => user.kind === kind).map(({ role }) => role);
    expect(ofKind('staff')).toEqual(roles.staff);
    expect(ofKind('customer')).toEqual(roles.customer);
  });

  it('have a name and an id of their own, the same every time', () => {
    expect(new Set(users.map(({ id }) => id)).size).toBe(users.length);
    expect(new Set(users.map(({ name }) => name)).size).toBe(users.length);
    expect(demoUsers(tenant)).toEqual(users);
  });
});

it('gives no user of one tenant to another', () => {
  const ids = tenants.flatMap((tenant) => demoUsers(tenant).map(({ id }) => id));
  expect(new Set(ids).size).toBe(ids.length);
});
