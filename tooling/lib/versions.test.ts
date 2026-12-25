import { describe, expect, it } from 'vitest';
import { type Manifest, manifestFiles, versionProblems } from './versions.ts';

const valid = `packages:
  - apps/*

# A comment.
minimumReleaseAge: 1440
minimumReleaseAgeStrict: true
minimumReleaseAgeExclude:
  - '@astryxdesign/core@0.7.35'

catalog:
  '@astryxdesign/cli': 0.7.35
  '@astryxdesign/core': 0.7.35 # Moves with the CLI.
  zod: 4.6.7
`;
const root: Manifest = { file: 'package.json', content: { packageManager: 'pnpm@12.30.1' } };
const manifest = (content: Manifest['content']): Manifest => ({ file: 'a/package.json', content });
const yamlProblems = (yaml: string) => versionProblems([root], yaml);
const manifestProblems = (content: Manifest['content']) =>
  versionProblems([root, manifest(content)], valid);

const git = 'git+https://example.com/zod.git';
const inexact = ['^4.6.7', '~4.6.7', '4.x', '4.6', 'latest', '*', '>=4.6.7', '4.6.7 || 5.0.0'];
const elsewhere = [git, 'https://example.com/zod-4.6.7.tgz', 'npm:zod@4.6.7', 'link:../zod', '-'];

describe('versionProblems', () => {
  it('accepts exact versions and references to them', () => {
    const content = {
      dependencies: { zod: 'catalog:', '@gaffyard/ui': 'workspace:*' },
      peerDependencies: { react: 'catalog:' },
    };
    expect(manifestProblems(content)).toEqual([]);
  });

  it.each([...inexact, ...elsewhere, ''])('rejects %j in the catalog', (version) => {
    const problems = yamlProblems(valid.replace('4.6.7', `'${version}'`));
    expect(problems).toEqual([expect.stringContaining('zod')]);
  });

  it.each(['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'])(
    'rejects a version of its own in %s',
    (field) => {
      for (const version of ['^4.6.7', '4.6.7', 'workspace:^', 'npm:zod@4.6.7']) {
        expect(manifestProblems({ [field]: { zod: version } })).toHaveLength(1);
      }
    },
  );

  it('rejects two versions of Astryx', () => {
    const mixed = valid.replace("core': 0.7.35", "core': 0.7.34");
    expect(yamlProblems(mixed)).toEqual([expect.stringContaining('0.7.35, 0.7.34')]);
  });

  it('rejects a missing catalog and named catalogs', () => {
    expect(yamlProblems(valid.replace('catalog:', 'other:'))).toContain(
      'pnpm-workspace.yaml: expected one catalog',
    );
    expect(yamlProblems(`${valid}catalogs:\n  old:\n    zod: 3.0.0\n`)).toHaveLength(1);
  });

  it.each(['pnpm@12', 'pnpm@^12.30.1', 'pnpm@12.30.1-', 'npm@12.30.1', 'xpnpm@12.30.1'])(
    'rejects the package manager %j',
    (packageManager) => {
      expect(manifestProblems({ packageManager })).toHaveLength(1);
      expect(versionProblems([{ ...root, content: { packageManager } }], valid)).toHaveLength(1);
    },
  );

  it('needs a package manager in the root package.json', () => {
    const missing = [expect.stringContaining('packageManager is missing')];
    expect(versionProblems([{ ...root, content: {} }], valid)).toEqual(missing);
    expect(versionProblems([], valid)).toEqual(missing);
  });
});

describe('settings that replace a version', () => {
  it.each(['overrides', 'resolutions'])('accepts only exact versions in %s', (field) => {
    const section = (version: string) => `${valid}${field}:\n  'zod@4>ms': ${version}\n`;
    expect(yamlProblems(section('4.6.7'))).toEqual([]);
    expect(manifestProblems({ [field]: { zod: '4.6.7' } })).toEqual([]);
    for (const version of [...inexact, ...elsewhere, 'catalog:', '']) {
      expect(yamlProblems(section(`'${version}'`)), version).toHaveLength(1);
      expect(manifestProblems({ [field]: { zod: version } }), version).toHaveLength(1);
      expect(manifestProblems({ pnpm: { [field]: { a: { zod: version } } } })).toHaveLength(1);
    }
  });

  it('accepts only exact versions in packageExtensions', () => {
    const section = (version: string) =>
      `${valid}packageExtensions:\n  react@19:\n    dependencies:\n      zod: ${version}\n`;
    const content = (version: string) => ({
      packageExtensions: { 'react@19': { dependencies: { zod: version } } },
    });
    expect(yamlProblems(section('4.6.7'))).toEqual([]);
    expect(manifestProblems(content('4.6.7'))).toEqual([]);
    expect(yamlProblems(section(git))).toHaveLength(1);
    expect(manifestProblems(content(git))).toHaveLength(1);
    expect(manifestProblems({ pnpm: content(git) })).toHaveLength(1);
  });

  it.each([
    `overrides: { zod: '${git}' }`,
    `"overrides":\n  zod: ${git}`,
    `overrides :\n  zod: ${git}`,
    `overrides:\n  zod:\n    ${git}`,
    `overrides:\n  zod: >-\n    ${git}`,
    `overrides:\n  ? zod\n  : ${git}`,
    `<<: *other`,
    `catalog:\n  zod: ${git}`,
  ])('does not overlook other ways to write it: %j', (yaml) => {
    expect(yamlProblems(`${valid}${yaml}\n`)).not.toEqual([]);
  });
});

describe('the release age', () => {
  it.each(['minimumReleaseAge: 1439', 'minimumReleaseAge: 0', 'minimumReleaseAge: 1e3', ''])(
    'rejects %j',
    (setting) => {
      expect(yamlProblems(valid.replace('minimumReleaseAge: 1440', setting))).toHaveLength(1);
    },
  );

  it('accepts a longer one', () => {
    expect(yamlProblems(valid.replace('1440', '10080'))).toEqual([]);
  });

  it('must be strict', () => {
    expect(yamlProblems(valid.replace('Strict: true', 'Strict: false'))).toHaveLength(1);
    expect(yamlProblems(valid.replace('minimumReleaseAgeStrict: true', ''))).toHaveLength(1);
  });

  it.each(['*', '@astryxdesign/*', '@astryxdesign/core', 'zod@*', 'zod@^4.6.7', 'zod@4.6.7 || 5'])(
    'rejects the exclusion %j',
    (exclusion) => {
      const yaml = valid.replace('@astryxdesign/core@0.7.35', exclusion);
      expect(yamlProblems(yaml)).toEqual([expect.stringContaining(exclusion)]);
    },
  );
});

describe('manifestFiles', () => {
  it('finds every package.json outside the fixtures', () => {
    const manifests = ['package.json', 'apps/web/package.json', 'tooling/new/package.json'];
    const others = [
      'tooling/boundary-fixtures/packages/ui/package.json',
      'tooling/lint-fixtures/package.json',
      'apps/web/other-package.json',
      'package.json.md',
    ];
    expect(manifestFiles([...manifests, ...others])).toEqual(manifests);
  });
});
