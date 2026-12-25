/**
 * The theme files that the Astryx CLI generates are committed, so a change of a theme source, of the
 * registered themes or of the Astryx version can leave them behind. This generates all of them again,
 * from nothing, in a temporary copy of the app folder, and compares.
 */
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { report } from './lib/repository-files.ts';

const app = path.join(import.meta.dirname, '../apps/web');
const registry = 'src/astryx-themes.ts';
const brandFolder = 'src/themes/gaffyard';
const brandSource = `${brandFolder}/gaffyardTheme.ts`;
const sources = [
  'package.json',
  'tsconfig.json',
  brandSource,
  `${brandFolder}/gaffyardTheme.doc.mjs`,
];

const copy = mkdtempSync(path.join(tmpdir(), 'gaffyard-themes-'));

function astryx(...args: string[]) {
  const { status, stdout, stderr } = spawnSync(
    path.join(copy, 'node_modules/.bin/astryx'),
    ['theme', ...args],
    { cwd: copy, encoding: 'utf8' },
  );
  if (status !== 0) {
    throw new Error(`astryx theme ${args.join(' ')} failed:\n${stdout}${stderr}`);
  }
}

/** The CLI keeps the names and the order of the themes in a comment of the file. */
function registeredThemes(): { themes: Record<string, string>; defaultThemeSlug: string } {
  const record = /@astryx-theme-record (\{.*\})/.exec(
    readFileSync(path.join(app, registry), 'utf8'),
  )?.[1];
  if (!record) {
    throw new Error(`${registry} has no record of the Astryx CLI`);
  }
  return JSON.parse(record);
}

function difference(file: string): string[] {
  const [committed, generated] = [app, copy].map((folder) => path.join(folder, file));
  if (committed && generated && existsSync(committed) && existsSync(generated)) {
    return readFileSync(committed).equals(readFileSync(generated)) ? [] : [`${file}: out of date`];
  }
  return [`${file}: ${committed && existsSync(committed) ? 'not generated' : 'missing'}`];
}

try {
  for (const file of sources) {
    cpSync(path.join(app, file), path.join(copy, file));
  }
  symlinkSync(path.join(app, 'node_modules'), path.join(copy, 'node_modules'));
  const { themes, defaultThemeSlug } = registeredThemes();
  astryx('build', brandSource);
  for (const slug of Object.keys(themes)) {
    astryx('add', slug);
  }
  astryx('use', defaultThemeSlug);

  const files = new Set([
    registry,
    ...[app, copy].flatMap((folder) =>
      readdirSync(path.join(folder, brandFolder)).map((file) => `${brandFolder}/${file}`),
    ),
  ]);
  const problems = [...files].flatMap(difference).map((problem) => `apps/web/${problem}`);
  if (problems.length > 0) {
    problems.push(
      'Run `pnpm themes:build` for the brand theme, `astryx theme add` for the others.',
    );
  }
  report(problems, `${files.size} theme files are what the Astryx CLI generates`);
} finally {
  rmSync(copy, { recursive: true, force: true });
}
