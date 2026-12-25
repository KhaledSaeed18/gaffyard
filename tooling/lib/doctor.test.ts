import { describe, expect, it } from 'vitest';
import { countStylexCreates, doctorProblems } from './doctor.ts';

const purityMessage = '3 findings (Styling 3): src/app/layout.tsx:1 imports the stylesheet';
const purity = { id: 'built-astryx-purity', status: 'warn', message: purityMessage };
const node = { id: 'node-version', status: 'pass', message: 'Node 24' };
const docs = { id: 'agent-docs', status: 'info', message: 'Not found' };

const problemsOf = (...checks: readonly object[]) =>
  doctorProblems(JSON.stringify({ data: { checks } }), 2);

describe('doctorProblems', () => {
  it('accepts one finding per stylex.create and one for globals.css', () => {
    expect(problemsOf(node, docs, purity)).toEqual([]);
    expect(
      doctorProblems(
        JSON.stringify({ data: { checks: [node, { ...purity, status: 'pass' }] } }),
        0,
      ),
    ).toEqual([]);
  });

  it.each(['fail', 'warn', 'error', 'skipped', ''])('rejects the status %j', (status) => {
    expect(problemsOf(purity, { ...node, status })).toHaveLength(1);
  });

  it.each(['fail', 'info', 'skipped'])('rejects an inspection with the status %j', (status) => {
    expect(problemsOf(node, { ...purity, status })).toHaveLength(1);
  });

  it('rejects a report without the inspection', () => {
    expect(problemsOf(node)).toEqual([expect.stringContaining('not inspected')]);
  });

  it.each([
    '4 findings (Styling 4): an inline style',
    '2 findings (Styling 2): one is missing',
    '4 findings (Styling 3, Astryx components 1): <div>',
    '4 findings (Styling 3, Icons 1): <svg>',
    'Found 3 styling problems',
    `${purityMessage}. 2 files went unread`,
    `${purityMessage}. Only the first 500 files were read`,
  ])('rejects the finding %j', (message) => {
    expect(problemsOf(node, { ...purity, message })).toHaveLength(1);
  });

  it.each([
    '',
    'Error: no config',
    'null',
    '[]',
    '{"data":{}}',
    '{"data":{"checks":[]}}',
    '{"data":{"checks":{}}}',
    '{"checks":[]}',
    '{"data":{"checks":[{"id":"a","state":"pass","message":""}]}}',
  ])('rejects the output %j', (output) => {
    expect(doctorProblems(output, 0)).toEqual([expect.stringContaining('unknown format')]);
  });
});

describe('countStylexCreates', () => {
  it('counts calls, not comments', () => {
    const source =
      '// stylex.create(\n/* stylex.create( */\nstylex.create({});\nstylex.create ({});';
    expect(countStylexCreates(source)).toBe(2);
  });
});
