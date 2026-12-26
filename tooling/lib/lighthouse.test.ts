import { describe, expect, it } from 'vitest';
import { judge, type Run, typicalRun } from './lighthouse.ts';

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

it('takes the run in the middle as the typical one', () => {
  const runs = [0.7, 0.99, 0.9].map((performance) => ({ ...good, performance }));
  expect(typicalRun(runs)).toBe(2);
});
