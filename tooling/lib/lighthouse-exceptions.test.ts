import { expect, it } from 'vitest';
import { exceptionProblems, lighthouseExceptions } from './lighthouse-exceptions.ts';

const today = new Date().toISOString().slice(0, 10);
const [exception] = lighthouseExceptions;
if (!exception) {
  throw new Error('Without an exception, this module and its test can go.');
}

it('has no exception that has ended or whose page is in the gate', () => {
  expect(exceptionProblems(lighthouseExceptions, today)).toEqual([]);
});

// A second list, so that nobody moves a date without noticing that it is a decision (DEC-56).
it('has the agreed exceptions and dates', () => {
  expect(lighthouseExceptions.map(({ page, until }) => `${page} until ${until}`)).toEqual([
    'northlight/en/admin/locations/* until 2027-03-31',
    'northlight/en/admin/locations/*/edit until 2027-03-31',
  ]);
});

it('holds on its last day and not on the one after', () => {
  const ending = [{ ...exception, until: '2027-03-31' }];
  expect(exceptionProblems(ending, '2027-03-31')).toEqual([]);
  expect(exceptionProblems(ending, '2027-04-01')).toEqual([
    expect.stringContaining('the exception ended on 2027-03-31'),
  ]);
});

it.each(['M8', '', '2027-13-01', 'never'])('rejects "%s" as a date', (until) => {
  expect(exceptionProblems([{ ...exception, until }], today)).toEqual([
    expect.stringContaining('is no date'),
  ]);
});

it('rejects an exception for a page that is measured', () => {
  const problemsWith = (measured: string) =>
    exceptionProblems([exception], '2026-12-26', { [measured]: 'private' });
  expect(problemsWith('northlight/en/admin/locations/loc_1')).toEqual([
    expect.stringContaining('is in the gate now'),
  ]);
  expect(problemsWith('northlight/en/admin/locations/loc_1/edit')).toEqual([]);
  expect(problemsWith('northlight/en/admin/locations/new')).toEqual([]);
});
