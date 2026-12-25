import { describe, it } from 'vitest';

const slow = true;

describe('orders', () => {
  it.skip('skip', () => {}); // expect: noSkippedTests
  it.only('only', () => {}); // expect: noFocusedTests
  it.todo('todo'); // expect: no-disabled-tests
  it.skipIf(slow)('skipIf', () => {}); // expect: no-disabled-tests
  it.runIf(slow)('runIf', () => {}); // expect: no-disabled-tests
  it.fails('fails', () => {}); // expect: no-disabled-tests
  it('option', { skip: true }, () => {}); // expect: no-disabled-tests
  it('context', (context) => context.skip()); // expect: no-disabled-tests
  it('runs', { timeout: 100 }, () => {});
});
describe.skip('skip', () => {}); // expect: noSkippedTests
describe.only('only', () => {}); // expect: noFocusedTests
