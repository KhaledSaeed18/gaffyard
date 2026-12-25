import { describe, it } from 'vitest';

const slow = true;

describe('orders', () => {
  it.skip('skip', () => {}); // expect: noSkippedTests
  it.only('only', () => {}); // expect: noFocusedTests
  it.skip.each([1])('skip each', () => {}); // expect: no-disabled-tests
  it.only.each([1])('only each', () => {}); // expect: noFocusedTests
  it.concurrent.skip.each([1])('skip each', () => {}); // expect: no-disabled-tests
  it.skip.for([1])('skip for', () => {}); // expect: no-disabled-tests
  it.each([1])('each', () => {});
  it.todo('todo'); // expect: no-disabled-tests
  it.skipIf(slow)('skipIf', () => {}); // expect: no-disabled-tests
  it.runIf(slow)('runIf', () => {}); // expect: no-disabled-tests
  it.fails('fails', () => {}); // expect: no-disabled-tests
  it('option', { skip: true }, () => {}); // expect: no-disabled-tests
  it('context', (context) => context.skip()); // expect: no-disabled-tests
  it('runs', { timeout: 100 }, () => {});
});
describe.skip('skip', () => {}); // expect: noSkippedTests
describe.skip.each([1])('skip each', () => {}); // expect: no-disabled-tests
describe.only('only', () => {}); // expect: noFocusedTests
