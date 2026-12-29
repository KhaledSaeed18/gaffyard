import 'server-only';
import { type DemoUser, demoUsers } from '@gaffyard/mock-api/demo-users';
import { currentSite } from '@/shared/tenant/current-tenant';

/** Whom a visitor of the page being rendered can sign in as. */
export async function currentDemoUsers(): Promise<readonly DemoUser[]> {
  const { tenant } = await currentSite();
  return demoUsers(tenant);
}
