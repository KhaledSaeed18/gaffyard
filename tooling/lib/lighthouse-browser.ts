import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const millisecondsToWritePort = 30_000;
const millisecondsBetweenLooks = 50;

/**
 * Starts the browser that Lighthouse talks to over a port. The browser chooses a free one itself and
 * writes it into the folder of its profile, so nothing can take it in between. When something fails, no
 * browser and no folder are left behind.
 */
export async function startBrowser(
  launch: (profile: string) => Promise<{ readonly close: () => Promise<void> }>,
  patience: number = millisecondsToWritePort,
): Promise<{ readonly port: number; readonly stop: () => Promise<void> }> {
  const profile = mkdtempSync(path.join(tmpdir(), 'lighthouse-'));
  let browser: Awaited<ReturnType<typeof launch>> | undefined;
  const stop = async () => {
    try {
      await browser?.close();
    } finally {
      rmSync(profile, { recursive: true, force: true });
    }
  };
  try {
    browser = await launch(profile);
    return { port: await writtenPort(profile, patience), stop };
  } catch (error) {
    await stop();
    throw error;
  }
}

/** The browser can write the file some time after it has started (DEC-56). */
async function writtenPort(profile: string, patience: number): Promise<number> {
  const end = performance.now() + patience;
  while (performance.now() < end) {
    const port = readPort(path.join(profile, 'DevToolsActivePort'));
    if (port !== undefined) {
      return port;
    }
    await sleep(millisecondsBetweenLooks);
  }
  throw new Error(`The browser wrote no port for Lighthouse within ${patience} ms`);
}

/** The first line has the port. Without the end of the line, the file is not written completely. */
function readPort(file: string): number | undefined {
  try {
    const port = /^(\d+)\r?\n/.exec(readFileSync(file, 'utf8'))?.[1];
    return port === undefined ? undefined : Number(port);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return;
    }
    throw error;
  }
}
