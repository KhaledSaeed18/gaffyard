/**
 * Checks of the repository as a whole that no linter makes: exact versions everywhere (rule G6), one
 * stylesheet with a fixed content (rule U5), and one Biome configuration, because a second one in a
 * subfolder would replace the rules there.
 */
import { readRepositoryFile, report, repositoryFiles } from './lib/repository-files.ts';
import { globalStylesheet, stylesheetProblems } from './lib/stylesheets.ts';
import { versionProblems } from './lib/versions.ts';

const files = repositoryFiles();
const manifests = files
  .filter((file) => /(?:^|\/)package\.json$/.test(file) && !file.startsWith('tooling/'))
  .map((file) => ({ file, content: JSON.parse(readRepositoryFile(file)) }));

const problems = [
  ...versionProblems(manifests, readRepositoryFile('pnpm-workspace.yaml')),
  ...stylesheetProblems(files, readRepositoryFile(globalStylesheet)),
  ...files
    .filter((file) => /(?:^|\/)\.?biome\.jsonc?$/.test(file) && file !== 'biome.json')
    .map((file) => `${file}: the only Biome configuration is biome.json in the root`),
];
report(problems, `Versions, stylesheets and Biome configuration checked in ${files.length} files`);
