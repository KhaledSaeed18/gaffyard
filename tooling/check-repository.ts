/**
 * Checks of the repository as a whole that no linter makes: exact versions everywhere (rule G6), one
 * stylesheet with a fixed content (rule U5), one Biome configuration with the agreed exceptions, and no
 * test file that every test runner passes over.
 */
import { biomeConfigProblems } from './lib/biome-config.ts';
import { readRepositoryFile, report, repositoryFiles } from './lib/repository-files.ts';
import { globalStylesheet, stylesheetProblems } from './lib/stylesheets.ts';
import { testFileProblems } from './lib/test-files.ts';
import { manifestFiles, versionProblems } from './lib/versions.ts';

const files = repositoryFiles();
const manifests = manifestFiles(files).map((file) => ({
  file,
  content: JSON.parse(readRepositoryFile(file)),
}));

const problems = [
  ...versionProblems(manifests, readRepositoryFile('pnpm-workspace.yaml')),
  ...stylesheetProblems(files, readRepositoryFile(globalStylesheet)),
  ...biomeConfigProblems(JSON.parse(readRepositoryFile('biome.json'))),
  // A second configuration in a subfolder would replace the rules there.
  ...files
    .filter((file) => /(?:^|\/)\.?biome\.jsonc?$/.test(file) && file !== 'biome.json')
    .map((file) => `${file}: the only Biome configuration is biome.json in the root`),
  ...testFileProblems(files),
];
report(
  problems,
  `Versions, stylesheets, Biome configuration and test files checked in ${files.length} files`,
);
