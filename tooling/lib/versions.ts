const exactVersion = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;
const workspaceReference = /^(?:catalog:|workspace:\*)$/;

const dependencyFields = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
] as const;

export interface Manifest {
  readonly file: string;
  readonly content: {
    readonly packageManager?: string;
  } & Partial<Record<(typeof dependencyFields)[number], Readonly<Record<string, string>>>>;
}

/**
 * Every version is exact, so that an update is always a change in this repository. That includes peer
 * dependencies: the packages are private, so a range would have no reader.
 */
export function versionProblems(manifests: readonly Manifest[], workspaceYaml: string): string[] {
  const catalog = readCatalog(workspaceYaml);
  const problems: string[] = [];
  if (catalog.length === 0 || /^catalogs:/m.test(workspaceYaml)) {
    problems.push('pnpm-workspace.yaml: expected one catalog');
  }
  for (const [name, version] of catalog) {
    if (!exactVersion.test(version)) {
      problems.push(`pnpm-workspace.yaml: ${name} is ${version}, not an exact version`);
    }
  }
  const astryxVersions = new Set(
    catalog.filter(([name]) => name.startsWith('@astryxdesign/')).map(([, version]) => version),
  );
  if (astryxVersions.size !== 1) {
    problems.push(
      `pnpm-workspace.yaml: all @astryxdesign/* packages need one version, found ${[...astryxVersions].join(', ') || 'none'} (rule G6)`,
    );
  }
  for (const { file, content } of manifests) {
    for (const field of dependencyFields) {
      for (const [name, version] of Object.entries(content[field] ?? {})) {
        if (!workspaceReference.test(version)) {
          problems.push(`${file}: ${name} is ${version}; use catalog: or workspace:*`);
        }
      }
    }
    const { packageManager } = content;
    if (packageManager !== undefined && !/^pnpm@\d+\.\d+\.\d+(?:\+\S+)?$/.test(packageManager)) {
      problems.push(`${file}: packageManager is ${packageManager}, not an exact version`);
    }
  }
  return problems;
}

/** The entries under `catalog:`. The file is written by hand and by pnpm, one entry per line. */
function readCatalog(yaml: string): [name: string, version: string][] {
  const block = /^catalog:\n((?:(?:[ \t].*)?\n)*)/m.exec(`${yaml}\n`)?.[1] ?? '';
  return block
    .split('\n')
    .filter((line) => line.trim() !== '' && !line.trim().startsWith('#'))
    .map((line) => {
      const [, name = line.trim(), version = ''] =
        /^\s+['"]?([^'":]+)['"]?:\s*['"]?([^'"#]*?)['"]?\s*(?:#.*)?$/.exec(line) ?? [];
      return [name, version];
    });
}
