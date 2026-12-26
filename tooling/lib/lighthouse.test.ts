import { describe, expect, it } from 'vitest';
import { judge, type PageException, type Run, typicalRun } from './lighthouse.ts';

const limits = {
  atLeast: { performance: 0.9 },
  atMost: {
    'largest-contentful-paint': 2500,
    'total-blocking-time': 300,
    'cumulative-layout-shift': 0.1,
  },
};
const good: Run = {
  performance: 0.95,
  'largest-contentful-paint': 1700,
  'total-blocking-time': 20,
  'cumulative-layout-shift': 0,
};
const problems = (...runs: readonly Run[]) => judge('a/en', runs, limits).problems;

describe('judge', () => {
  it('accepts values on the limit', () => {
    const onLimit = { ...good, performance: 0.9, 'cumulative-layout-shift': 0.1 };
    expect(problems(onLimit, onLimit, onLimit)).toEqual([]);
  });

  it('is not upset by one bad run', () => {
    expect(
      problems(good, { ...good, performance: 0.1, 'total-blocking-time': 9000 }, good),
    ).toEqual([]);
  });

  it('notices what is bad in most runs', () => {
    const bad = { ...good, performance: 0.89, 'largest-contentful-paint': 2501 };
    expect(problems(bad, good, bad)).toEqual([
      'a/en: performance is 0.89, expected at least 0.9',
      'a/en: largest-contentful-paint is 2501, expected at most 2500',
    ]);
  });

  it.each([null, undefined])('does not take %s for a good value', (value) => {
    expect(problems(good, { ...good, 'total-blocking-time': value ?? null }, good)).toEqual([
      'a/en: total-blocking-time was not measured in every run',
    ]);
  });

  it('fails without a run', () => {
    expect(problems()).toHaveLength(4);
  });

  it('shows every run', () => {
    expect(judge('a/en', [good, good], limits).summary).toContain(
      '  largest-contentful-paint: 1700, 1700 (limit 2500)',
    );
  });
});

describe('judge with an exception', () => {
  const exception: PageException = {
    lifts: ['performance', 'total-blocking-time'],
    until: '2027-03-31',
    hasEnded: false,
  };
  const slow: Run = { ...good, performance: 0.82, 'total-blocking-time': 394 };
  const judged = (run: Run, changes?: Partial<PageException>) =>
    judge('a/en', [run, run, run], limits, { ...exception, ...changes });

  it('accepts what is lifted, and says so with the value, the limit and the last day', () => {
    expect(judged(slow)).toMatchObject({
      problems: [],
      excepted: [
        'excepted until 2027-03-31: performance is 0.82, expected at least 0.9',
        'excepted until 2027-03-31: total-blocking-time is 394, expected at most 300',
      ],
    });
  });

  it('says nothing about a value within the limit', () => {
    expect(judged(good)).toMatchObject({ problems: [], excepted: [] });
    expect(judged({ ...good, 'total-blocking-time': 301 }).excepted).toHaveLength(1);
  });

  it.each([
    ['largest-contentful-paint', 2501, 2500],
    ['cumulative-layout-shift', 0.11, 0.1],
  ])('still fails for %s', (name, value, limit) => {
    expect(judged({ ...slow, [name]: value })).toMatchObject({
      problems: [`a/en: ${name} is ${value}, expected at most ${limit}`],
      excepted: [expect.any(String), expect.any(String)],
    });
  });

  it('lifts only what it names', () => {
    expect(judged(slow, { lifts: ['performance'] }).problems).toEqual([
      'a/en: total-blocking-time is 394, expected at most 300',
    ]);
  });

  it('fails after the last day and names the exception', () => {
    expect(judged(slow, { hasEnded: true })).toMatchObject({
      problems: [
        'a/en: performance is 0.82, expected at least 0.9 (its exception ended on 2027-03-31, DEC-56)',
        'a/en: total-blocking-time is 394, expected at most 300 (its exception ended on 2027-03-31, DEC-56)',
      ],
      excepted: [],
    });
    expect(judged(good, { hasEnded: true })).toMatchObject({ problems: [], excepted: [] });
  });

  it('does not take a missing value for a lifted one', () => {
    expect(judged({ ...slow, 'total-blocking-time': null }).problems).toEqual([
      'a/en: total-blocking-time was not measured in every run',
    ]);
  });
});

it('takes the run in the middle as the typical one', () => {
  const runs = [0.7, 0.99, 0.9].map((performance) => ({ ...good, performance }));
  expect(typicalRun(runs)).toBe(2);
});
