import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  exceptionFor,
  liftedLimitProblems,
  liftedLimits,
  unmeasuredPageProblems,
  unmeasuredPages,
} from './lighthouse-exceptions.ts';

const [lifted] = liftedLimits;
const [unmeasured] = unmeasuredPages;
if (!(lifted && unmeasured)) {
  throw new Error('Without an exception of a kind, its code and its tests can go.');
}

const lastMoment = new Date('2027-03-31T23:59:59.999Z');
const dayAfter = new Date('2027-04-01T00:00:00.000Z');
const noDates = ['M8', '', '2027-13-01', 'never'];

describe('a page of the gate with lifted limits', () => {
  afterEach(() => vi.unstubAllEnvs());

  const list = 'northlight/en/admin/locations';
  const ending = [{ ...lifted, until: '2027-03-31' }];

  it('has an exception that says what it lifts and until when', () => {
    expect(exceptionFor(list, lastMoment, ending)).toEqual({
      lifts: ['performance', 'total-blocking-time'],
      until: '2027-03-31',
      hasEnded: false,
    });
  });

  it.each([
    'northlight/en',
    'northlight/en/ops',
    'sahra/ar/account',
    'sahra/en/admin/locations',
    'northlight/en/admin/locations/loc_1',
  ])('leaves %s without one', (page) => {
    expect(exceptionFor(page, lastMoment)).toBeUndefined();
  });

  // West of Greenwich the last day is still going on, and east of it the next one has begun.
  it.each([
    ['UTC', 0],
    ['America/Los_Angeles', 420],
    ['Asia/Dubai', -240],
  ])('ends with its last day in UTC, on a computer in %s', (zone, offset) => {
    vi.stubEnv('TZ', zone);
    expect(dayAfter.getTimezoneOffset()).toBe(offset);
    expect(exceptionFor(list, lastMoment, ending)?.hasEnded).toBe(false);
    expect(exceptionFor(list, dayAfter, ending)?.hasEnded).toBe(true);
  });

  it('is in the gate', () => {
    expect(liftedLimitProblems()).toEqual([]);
    const stale = [{ ...lifted, pages: [list, 'northlight/en/admin/gone'] }];
    expect(liftedLimitProblems(stale)).toEqual([
      expect.stringContaining('northlight/en/admin/gone: is not in the Lighthouse gate'),
    ]);
  });

  it.each(noDates)('rejects "%s" as a date', (until) => {
    expect(liftedLimitProblems([{ ...lifted, pages: [list], until }])).toEqual([
      expect.stringContaining('is no date'),
    ]);
  });
});

describe('a page that is not measured', () => {
  it('has no exception that has ended or whose page is in the gate', () => {
    expect(unmeasuredPageProblems(unmeasuredPages, new Date())).toEqual([]);
  });

  it('holds on its last day and not on the one after', () => {
    const ending = [{ ...unmeasured, until: '2027-03-31' }];
    expect(unmeasuredPageProblems(ending, lastMoment)).toEqual([]);
    expect(unmeasuredPageProblems(ending, dayAfter)).toEqual([
      expect.stringContaining('the exception ended on 2027-03-31'),
    ]);
  });

  it.each(noDates)('rejects "%s" as a date', (until) => {
    expect(unmeasuredPageProblems([{ ...unmeasured, until }], lastMoment)).toEqual([
      expect.stringContaining('is no date'),
    ]);
  });

  it('rejects an exception for a page that is measured', () => {
    const problemsWith = (measured: string) =>
      unmeasuredPageProblems([unmeasured], lastMoment, { [measured]: 'private' });
    expect(problemsWith('northlight/en/admin/locations/loc_1')).toEqual([
      expect.stringContaining('is in the gate now'),
    ]);
    expect(problemsWith('northlight/en/admin/locations/loc_1/edit')).toEqual([]);
    expect(problemsWith('northlight/en/admin/locations/new')).toEqual([]);
  });
});
