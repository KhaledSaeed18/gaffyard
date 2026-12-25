import { test } from '@playwright/test';

test.skip('skip', () => {}); // expect: noSkippedTests
test.only('only', () => {}); // expect: noFocusedTests
test.fixme('fixme', () => {}); // expect: noSkippedTests
test.fail('fail', () => {}); // expect: no-disabled-tests
test.describe.only('only', () => {}); // expect: noFocusedTests
test('runs', () => {});
