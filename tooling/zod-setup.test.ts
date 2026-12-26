import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.join(import.meta.dirname, '..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

/** Any import that brings the code of Zod, on one line or on several. One of types only does not. */
const zodImports = [
  /^\s*(?:import|export)\s+(?!type\b)[^;'"]*?\bfrom\s*['"]zod(?:\/[^'"]*)?['"]/m,
  /^\s*import\s*['"]zod(?:\/[^'"]*)?['"]/m,
  /\b(?:import|require)\s*\(\s*['"]zod(?:\/[^'"]*)?['"]/,
];
const usesZod = (source: string) => zodImports.some((pattern) => pattern.test(source));

const setups = new Set(["import './zod-setup.ts';", "import '@gaffyard/contracts/zod-setup';"]);
const setsUpFirst = (source: string) => setups.has(source.split('\n', 1)[0] ?? '');

/** The code that ships. In a test nothing depends on the policy of a browser. */
const files = globSync(['packages/*/src/**/*.{ts,tsx}', 'apps/web/src/**/*.{ts,tsx}'], {
  cwd: root,
}).filter((file) => !/\.test\.tsx?$/.test(file) && !file.endsWith('/zod-setup.ts'));
const withZod = files.filter((file) => usesZod(read(file)));

/** A schema that is created first makes the browser report a violation of the policy (DEC-43). */
describe('modules that create schemas', () => {
  it.each([
    "import { z } from 'zod';",
    "import * as z from 'zod';",
    "import {\n  type ZodType,\n  z,\n} from 'zod';",
    'import zod from "zod/v4";',
    "export { z } from 'zod';",
    "const { z } = await import('zod');",
  ])('are found by %j', (source) => {
    expect(usesZod(`import { a } from './a';\n${source}\n`)).toBe(true);
  });

  it.each(["import type { z } from 'zod';", "import { a } from './zod';", "const a = 'zod';"])(
    'are not found by %j',
    (source) => {
      expect(usesZod(source)).toBe(false);
    },
  );

  it('are in the contracts, in the mock API and in the app', () => {
    expect(withZod).toEqual(
      expect.arrayContaining([
        'packages/contracts/src/location.ts',
        'packages/mock-api/src/behaviour.ts',
        'apps/web/src/env.schema.ts',
      ]),
    );
  });

  it.each(withZod)('%s sets Zod up before anything else', (file) => {
    expect(setsUpFirst(read(file))).toBe(true);
  });
});
