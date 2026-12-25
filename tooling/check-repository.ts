/**
 * Checks of the repository as a whole that no linter makes: exact versions everywhere (rule G6), one
 * stylesheet with a fixed content (rule U5), one configuration each of Biome and Turborepo, with the
 * agreed settings, the agreed gates in `pnpm check` and settings of knip, and no test file that every
 * runner passes over.
 */
import { biomeConfigProblems } from './lib/biome-config.ts';
import {
  checkScriptProblems,
  knipKeyProblems,
  knipProblems,
  nestedTurboProblems,
  turboProblems,
} from './lib/gate-settings.ts';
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
  ...checkScriptProblems(JSON.parse(readRepositoryFile('package.json'))),
  ...knipProblems(JSON.parse(readRepositoryFile('knip.json'))),
  ...knipKeyProblems(manifests),
  ...turboProblems(JSON.parse(readRepositoryFile('turbo.json'))),
  ...nestedTurboProblems(files),
  // A second configuration in a subfolder would replace the rules there.
  ...files
    .filter((file) => /(?:^|\/)\.?biome\.jsonc?$/.test(file) && file !== 'biome.json')
    .map((file) => `${file}: the only Biome configuration is biome.json in the root`),
  ...testFileProblems(files),
];
report(
  problems,
  `Versions, stylesheets, settings of the gates and test files checked in ${files.length} files`,
);
