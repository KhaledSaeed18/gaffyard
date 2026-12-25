import { parseWorkspaceYaml, type Section } from './workspace-yaml.ts';

const exactVersion = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;
const workspaceReference = /^(?:catalog:|workspace:\*)$/;
/** A release-age exception names one version of one package: no wildcard, and no name on its own. */
const exactPackage = /^(?:@[\w.-]+\/)?[\w.-]+@\d+\.\d+\.\d+(?:-[\w.]+)?$/;
/** One day. A lower value is a decision (rule G6). */
const minimumReleaseAge = 1440;

const dependencyFields = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
] as const;
/** Settings that replace a version from the catalog, in `pnpm-workspace.yaml` or a `package.json`. */
const replacementFields = ['overrides', 'packageExtensions', 'resolutions'] as const;

type Replacements = Partial<Record<(typeof replacementFields)[number], unknown>>;

export interface Manifest {
  readonly file: string;
  readonly content: {
    readonly packageManager?: string;
    readonly pnpm?: Replacements;
  } & Replacements &
    Partial<Record<(typeof dependencyFields)[number], Readonly<Record<string, string>>>>;
}

/** Every `package.json` of the repository, without those of the fixtures. */
export function manifestFiles(files: readonly string[]): string[] {
  return files.filter(
    (file) =>
      /(?:^|\/)package\.json$/.test(file) && !/^tooling\/(?:lint|boundary)-fixtures\//.test(file),
  );
}

/**
 * Every version is exact, so that an update is always a change in this repository. That includes peer
 * dependencies: the packages are private, so a range would have no reader.
 */
export function versionProblems(manifests: readonly Manifest[], workspaceYaml: string): string[] {
  const { sections, problems: formatProblems } = parseWorkspaceYaml(workspaceYaml);
  return [
    ...[
      ...formatProblems,
      ...catalogProblems(sections),
      ...releaseAgeProblems(sections),
      ...replacementFields.flatMap((field) => replacementSectionProblems(field, sections)),
    ].map((problem) => `pnpm-workspace.yaml: ${problem}`),
    ...manifests.flatMap(({ file, content }) =>
      manifestProblems(content).map((problem) => `${file}: ${problem}`),
    ),
    ...packageManagerProblems(manifests),
  ];
}

function catalogProblems(sections: ReadonlyMap<string, Section>): string[] {
  const catalog = sections.get('catalog')?.entries ?? [];
  const problems = catalog
    .filter(({ value }) => !exactVersion.test(value))
    .map(({ name, value }) => `${name} is ${value}, not an exact version`);
  if (catalog.length === 0 || sections.has('catalogs')) {
    problems.push('expected one catalog');
  }
  const astryxVersions = new Set(
    catalog.filter(({ name }) => name.startsWith('@astryxdesign/')).map(({ value }) => value),
  );
  if (astryxVersions.size !== 1) {
    problems.push(
      `all @astryxdesign/* packages need one version, found ${[...astryxVersions].join(', ') || 'none'} (rule G6)`,
    );
  }
  return problems;
}

function releaseAgeProblems(sections: ReadonlyMap<string, Section>): string[] {
  const problems: string[] = [];
  const age = sections.get('minimumReleaseAge')?.value ?? '';
  if (!/^\d+$/.test(age) || Number(age) < minimumReleaseAge) {
    problems.push(
      `minimumReleaseAge is ${age || 'missing'}, expected at least ${minimumReleaseAge}`,
    );
  }
  // Without it pnpm installs a version that is too new when no older one matches, and an exact
  // version never has an older match.
  if (sections.get('minimumReleaseAgeStrict')?.value !== 'true') {
    problems.push('minimumReleaseAgeStrict must be true');
  }
  const exclusions = sections.get('minimumReleaseAgeExclude');
  for (const exclusion of exclusions ? [exclusions.value, ...exclusions.items] : []) {
    if (exclusion !== '' && !exactPackage.test(exclusion)) {
      problems.push(`minimumReleaseAgeExclude has ${exclusion}; name one exact version per line`);
    }
  }
  return problems;
}

function replacementSectionProblems(
  field: (typeof replacementFields)[number],
  sections: ReadonlyMap<string, Section>,
): string[] {
  const section = sections.get(field);
  if (!section) {
    return [];
  }
  const values = section.entries.filter(
    // In packageExtensions, a name without a value starts a nested block.
    ({ value }) => field !== 'packageExtensions' || value !== '',
  );
  return [
    ...[section.value, ...section.items]
      .filter((value) => value !== '')
      .map((value) => `${field} has ${value}; write one "name: version" per line`),
    ...values
      .filter(({ value }) => !exactVersion.test(value))
      .map(({ name, value }) => `${field}: ${name} is ${value}, not an exact version`),
  ];
}

function manifestProblems(content: Manifest['content']): string[] {
  const dependencies = dependencyFields
    .flatMap((field) => Object.entries(content[field] ?? {}))
    .filter(([, version]) => !workspaceReference.test(version))
    .map(([name, version]) => `${name} is ${version}; use catalog: or workspace:*`);
  const replacements = [content, content.pnpm ?? {}]
    .flatMap((fields) => replacementFields.map((field) => ({ field, value: fields[field] })))
    .flatMap(({ field, value }) =>
      leaves(value)
        .filter((leaf) => typeof leaf !== 'string' || !exactVersion.test(leaf))
        .map((leaf) => `${field} has ${leaf}, not an exact version`),
    );
  return [...dependencies, ...replacements];
}

function leaves(value: unknown): unknown[] {
  if (value === undefined) {
    return [];
  }
  return typeof value === 'object' && value !== null
    ? Object.values(value).flatMap(leaves)
    : [value];
}

/** The root needs one, because CI takes the pnpm version from it. */
function packageManagerProblems(manifests: readonly Manifest[]): string[] {
  const root = manifests.find(({ file }) => file === 'package.json');
  return [...new Set([root, ...manifests.filter(({ content }) => content.packageManager)])]
    .filter(
      (manifest) =>
        !/^pnpm@\d+\.\d+\.\d+(?:\+sha\d+\.[\da-f]+)?$/.test(manifest?.content.packageManager ?? ''),
    )
    .map(
      (manifest) =>
        `${manifest?.file ?? 'package.json'}: packageManager is ${manifest?.content.packageManager ?? 'missing'}, expected pnpm with an exact version`,
    );
}
