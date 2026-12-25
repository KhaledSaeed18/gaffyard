/**
 * Copies the pictures that a failed run of CI took on Linux into the working folder (doc 05, section 8):
 *
 *   pnpm pictures:download <run id>
 *
 * Anybody can open a pull request, and its run decides what the download contains. So it goes to a
 * temporary folder first, and only pictures of the list in `visual/settings.ts` leave it.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { temporaryFolder } from './lib/temporary-folder.ts';
import { pictureFiles } from './visual/settings.ts';

const root = path.join(import.meta.dirname, '..');
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function copyPictures(download: string): { copied: number; problems: string[] } {
  const expected = new Set(pictureFiles('linux'));
  // A link is not a file here, so nothing outside the folder is read.
  const entries = readdirSync(download, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => {
      const source = path.join(entry.parentPath, entry.name);
      const file = path.relative(download, source).replaceAll(path.sep, '/');
      const isPicture =
        entry.isFile() &&
        expected.has(file) &&
        readFileSync(source).subarray(0, pngSignature.length).equals(pngSignature);
      return { source, file, isPicture };
    });
  const pictures = entries.filter(({ isPicture }) => isPicture);
  for (const { source, file } of pictures) {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(source, target);
  }
  const copied = new Set(pictures.map(({ file }) => file));
  return {
    copied: copied.size,
    problems: [
      ...entries
        .filter(({ isPicture }) => !isPicture)
        // Quoted, because a name can contain characters that control the terminal.
        .map(({ file }) => `Refused ${JSON.stringify(file)}: it is not a picture of the list`),
      ...[...expected]
        .filter((file) => !copied.has(file))
        .map((file) => `Missing ${file}: it stays as it was`),
    ],
  };
}

function downloadPictures(runId: string): void {
  const download = temporaryFolder('pictures');
  try {
    const { status } = spawnSync(
      'gh',
      ['run', 'download', runId, '--name', 'pictures-linux', '--dir', download],
      { cwd: root, stdio: 'inherit' },
    );
    if (status !== 0) {
      throw new Error(`gh could not download "pictures-linux" of the run ${runId}`);
    }
    const { copied, problems } = copyPictures(download);
    console.log(`${copied} pictures copied. Look at each one that changed before you commit it.`);
    if (problems.length > 0) {
      throw new Error(problems.join('\n'));
    }
  } finally {
    rmSync(download, { recursive: true, force: true });
  }
}

const [runId = ''] = process.argv.slice(2);
try {
  if (!/^\d+$/.test(runId)) {
    throw new Error('Usage: pnpm pictures:download <run id>');
  }
  downloadPictures(runId);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
