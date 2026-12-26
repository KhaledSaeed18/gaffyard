import { describe, expect, it } from 'vitest';
import { describeMachine, type HostSpeed, hostSpeedSummary, runLines } from './host-speed.ts';

const machine = { cpu: 'Some Processor', logicalProcessors: 4 };
const speed: HostSpeed = {
  benchmarkIndex: 1512.5,
  cpuSlowdown: 4,
  mainThreadWork: 801.4,
  longestTask: 120.6,
};

describe('describeMachine', () => {
  it('names the processor once and counts the logical ones', () => {
    const one = { model: 'Some Processor ' };
    expect(describeMachine([one, one, one, one])).toEqual(machine);
  });

  it('names every kind, and says so when it knows none', () => {
    expect(describeMachine([{ model: 'A' }, { model: 'B' }]).cpu).toBe('A, B');
    expect(describeMachine([])).toEqual({ cpu: 'unknown', logicalProcessors: 0 });
  });
});

describe('hostSpeedSummary', () => {
  it('shows every run, and a slowdown as it was', () => {
    const slower = { ...speed, benchmarkIndex: 990, cpuSlowdown: 2.75, longestTask: null };
    expect(hostSpeedSummary([speed, slower]).split('\n')).toEqual([
      '  benchmark index of the host: 1513, 990',
      '  processor slowdown: 4, 2.75',
      '  main-thread work: 801, 801',
      '  longest task: 121, NaN',
    ]);
  });
});

describe('runLines', () => {
  it('writes one line for each run, which can be read on its own', () => {
    const run = { performance: 0.95, 'total-blocking-time': 48.397 };
    const missing = { 'total-blocking-time': null };
    const lines = runLines('a/en', machine, [
      { run, speed },
      { run: missing, speed: { ...speed, mainThreadWork: null } },
    ]);
    const found = lines.map((line) => JSON.parse(line.replace(/^lighthouse-run /, '')));
    expect(found).toEqual([
      { page: 'a/en', run: 1, ...machine, ...speed, ...run },
      { page: 'a/en', run: 2, ...machine, ...speed, ...missing, mainThreadWork: null },
    ]);
    expect(lines.join('')).not.toContain('\n');
  });
});
