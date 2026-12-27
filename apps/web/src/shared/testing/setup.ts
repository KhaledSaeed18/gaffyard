import { tenantIdSchema } from '@gaffyard/contracts/tenant';
import { beforeEach } from 'vitest';
import { resetMockApi, startMockApi } from '@/shared/api/mock/mock-host';

/** Every test starts with the seed of one tenant and an API that behaves (doc 05, section 8). */
beforeEach(async () => {
  sessionStorage.clear();
  await startMockApi({
    id: tenantIdSchema.parse('ten_test'),
    slug: 'test',
    defaultLocale: 'en',
  });
  await resetMockApi();
});
