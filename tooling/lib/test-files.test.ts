import { describe, expect, it } from 'vitest';
import { testFileProblems } from './test-files.ts';

describe('testFileProblems', () => {
  it('accepts what a test runner collects, and files that are no tests', () => {
    const files = [
      'apps/web/e2e/home.spec.ts',
      'apps/web/src/env.test.ts',
      'apps/web/src/shared/shell/area-error.test.tsx',
      'apps/web/src/features/locations/components/locations-screen.test.tsx',
      'packages/contracts/src/money.test.ts',
      'packages/domain/src/pricing/tax.test.ts',
      'packages/mock-api/src/tenants.test.ts',
      'packages/ui/src/Money.test.tsx',
      'packages/ui/test/layered.test.tsx',
      'packages/ui/test/layered.tsx',
      'tooling/scripts.test.ts',
      'tooling/lib/versions.test.ts',
      'tooling/lint-fixtures/apps/web/e2e/orders.spec.ts',
    ];
    expect(testFileProblems(files)).toEqual([]);
  });

  it.each([
    'packages/ui/src/Money.spec.tsx',
    'packages/ui/src/Money.tests.tsx',
    'packages/ui/src/Money_test.tsx',
    'packages/ui/src/money.test.ts',
    'packages/ui/Money.test.tsx',
    'packages/domain/src/money.spec.ts',
    'packages/domain/test/money.test.ts',
    'packages/mock-api/test/tenants.test.ts',
    'apps/web/e2e/page.test.tsx',
    'apps/web/src/shared/shell/area-error.spec.tsx',
    'apps/web/src/env.spec.ts',
    'apps/web/e2e/home.test.ts',
    'tooling/stylex/options.test.ts',
  ])('rejects %s', (file) => {
    expect(testFileProblems([file])).toEqual([expect.stringContaining(file)]);
  });
});
