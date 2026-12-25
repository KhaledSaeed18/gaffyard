import { describe, expect, it } from 'vitest';
import { type Manifest, versionProblems } from './versions.ts';

const yaml = (entries: string) => `packages:\n  - apps/*\n\ncatalog:\n${entries}\nother: 1\n`;
const valid = yaml("  '@astryxdesign/cli': 0.7.35\n  '@astryxdesign/core': 0.7.35\n  zod: 4.6.7");
const manifest = (content: Manifest['content']): Manifest => ({ file: 'a/package.json', content });

describe('versionProblems', () => {
  it('accepts exact versions and references to them', () => {
    const content = {
      packageManager: 'pnpm@12.30.1',
      dependencies: { zod: 'catalog:', '@gaffyard/ui': 'workspace:*' },
      peerDependencies: { react: 'catalog:' },
    };
    expect(versionProblems([manifest(content)], valid)).toEqual([]);
  });

  it.each(['^4.6.7', '~4.6.7', '4.x', '4.6', 'latest', '*', '>=4.6.7', ''])(
    'rejects %j in the catalog',
    (version) => {
      const problems = versionProblems([], valid.replace('4.6.7', `'${version}'`));
      expect(problems).toEqual([expect.stringContaining('zod')]);
    },
  );

  it.each(['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'])(
    'rejects a version of its own in %s',
    (field) => {
      for (const version of ['^4.6.7', '4.6.7', 'workspace:^', 'npm:zod@4.6.7']) {
        expect(versionProblems([manifest({ [field]: { zod: version } })], valid)).toHaveLength(1);
      }
    },
  );

  it('rejects two versions of Astryx', () => {
    const mixed = valid.replace("core': 0.7.35", "core': 0.7.34");
    expect(versionProblems([], mixed)).toEqual([expect.stringContaining('0.7.35, 0.7.34')]);
  });

  it('rejects a package manager without an exact version', () => {
    expect(versionProblems([manifest({ packageManager: 'pnpm@12' })], valid)).toHaveLength(1);
  });

  it('rejects a missing catalog and named catalogs', () => {
    expect(versionProblems([], 'packages: []\n')).toContain(
      'pnpm-workspace.yaml: expected one catalog',
    );
    expect(versionProblems([], `${valid}catalogs:\n  old:\n    zod: 3.0.0\n`)).toHaveLength(1);
  });
});
