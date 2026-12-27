/**
 * Checks of the repository as a whole that no linter makes: exact versions everywhere (rule G6), one
 * stylesheet with a fixed content (rule U5), one configuration each of Biome and Turborepo, with the
 * agreed settings, the agreed gates in `pnpm check`, settings of knip, limits of Lighthouse with their
 * exceptions and jobs of CI, no test file that every runner passes over, and the agreed settings and
 * complete pictures of the picture comparison.
 */
import { biomeConfigProblems } from './lib/biome-config.ts';
import { workflowProblems } from './lib/ci-workflow.ts';
import {
  agreedTextProblems,
  checkScriptProblems,
  gateEnvironmentProblems,
  knipKeyProblems,
  knipProblems,
  lighthouseExceptionProblems,
  lighthouseProblems,
  nestedTurboProblems,
  turboProblems,
} from './lib/gate-settings.ts';
import { lighthouseSettings } from './lib/lighthouse.ts';
import { liftedLimitProblems, liftedLimits, unmeasuredPages } from './lib/lighthouse-exceptions.ts';
import {
  pictureConfigProblems,
  pictureFileProblems,
  pictureSettingProblems,
} from './lib/pictures.ts';
import {
  readRepositoryFile,
  report,
  repositoryFileSize,
  repositoryFiles,
} from './lib/repository-files.ts';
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
  ...lighthouseProblems(lighthouseSettings),
  ...lighthouseExceptionProblems(liftedLimits, unmeasuredPages),
  ...liftedLimitProblems(),
  ...agreedTextProblems(readRepositoryFile),
  ...gateEnvironmentProblems(readRepositoryFile),
  ...workflowProblems(readRepositoryFile),
  // A second configuration in a subfolder would replace the rules there.
  ...files
    .filter((file) => /(?:^|\/)\.?biome\.jsonc?$/.test(file) && file !== 'biome.json')
    .map((file) => `${file}: the only Biome configuration is biome.json in the root`),
  ...testFileProblems(files),
  ...pictureSettingProblems(),
  ...pictureConfigProblems(files, readRepositoryFile),
  ...pictureFileProblems(files, repositoryFileSize),
];
report(
  problems,
  `Versions, stylesheets, settings of the gates, test files and pictures checked in ${files.length} files`,
);
