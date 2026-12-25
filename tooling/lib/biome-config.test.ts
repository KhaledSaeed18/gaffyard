import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { biomeConfigProblems } from './biome-config.ts';

const text = readFileSync(path.join(import.meta.dirname, '../../biome.json'), 'utf8');
/** The configuration of the project, with one place in its text replaced. */
const changed = (from: string, to: string) => {
  expect(text).toContain(from);
  return JSON.parse(text.replace(from, () => to));
};
const lintOff = '{ "includes": ["apps/web/src/features/**"], "linter": { "enabled": false } }';
const ruleOff =
  '{ "includes": ["apps/web/src/features/**"], "linter": { "rules": { "suspicious": { "noExplicitAny": "off" } } } }';

describe('biomeConfigProblems', () => {
  it('accepts the configuration of the project', () => {
    expect(biomeConfigProblems(JSON.parse(text))).toEqual([]);
  });

  it.each([
    ['a switch', '"linter": {', '"linter": { "enabled": false,'],
    ['a formatter switch', '"formatter": {', '"formatter": { "enabled": false,'],
    ['paths of the linter', '"linter": {', '"linter": { "includes": ["packages/**"],'],
    ['an inherited file', '"files": {', '"extends": ["./other.json"], "files": {'],
    ['an override that switches lint off', '"overrides": [', `"overrides": [${lintOff},`],
    ['an override that switches a rule off', '"overrides": [', `"overrides": [${ruleOff},`],
    [
      'a rule in an existing override',
      '"noInlineStyles": "error"',
      '"noInlineStyles": "error", "noEnum": "off"',
    ],
    ['a lower level in an override', '"noInlineStyles": "error"', '"noInlineStyles": "off"'],
    ['a wider override', '["apps/web/src/features/*/index.ts"]', '["apps/web/src/features/**"]'],
    ['a new exclusion', '"!pnpm-lock.yaml",', '"!pnpm-lock.yaml", "!packages/ui/src",'],
    ['an exclusion for a plugin', '"packages/ui/templates/**"', '"!packages/ui/src/Money.tsx"'],
  ])('rejects %s', (_name, from, to) => {
    expect(biomeConfigProblems(changed(from, to))).not.toEqual([]);
  });
});
