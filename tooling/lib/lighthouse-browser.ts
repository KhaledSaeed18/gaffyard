import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { lighthouseSettings } from './lighthouse.ts';

const millisecondsBetweenLooks = 50;

/** What is needed of the context that Playwright gives for a browser with a profile of its own. */
interface Browser {
  readonly close: () => Promise<void>;
  /** Also when the browser crashed or was stopped from outside. */
  readonly once: (event: 'close', listener: () => void) => unknown;
}

/**
 * Starts the browser that Lighthouse talks to over a port. The browser chooses a free one itself and
 * writes it into the folder of its profile, so nothing can take it in between. When something fails, no
 * browser and no folder are left behind.
 */
export async function startBrowser(
  launch: (profile: string) => Promise<Browser>,
  patience: number = lighthouseSettings.millisecondsForPort,
): Promise<{ readonly port: number; readonly stop: () => Promise<void> }> {
  const profile = mkdtempSync(path.join(tmpdir(), 'lighthouse-'));
  const removeProfile = () => rmSync(profile, { recursive: true, force: true });
  let browser: Browser | undefined;
  const stop = async () => {
    try {
      await browser?.close();
    } catch (error) {
      throw await errorAfter(error, removeProfile);
    }
    removeProfile();
  };
  try {
    browser = await launch(profile);
    let gone = false;
    browser.once('close', () => {
      gone = true;
    });
    return { port: await writtenPort(profile, patience, () => gone), stop };
  } catch (error) {
    throw await errorAfter(error, stop);
  }
}

/**
 * Cleans up after an error and returns what to throw: the error, or both when the clean-up fails too.
 * With `finally` the second one would hide the first, which says what went wrong.
 */
export async function errorAfter(error: unknown, cleanUp: () => unknown): Promise<unknown> {
  try {
    await cleanUp();
    return error;
  } catch (second) {
    return new AggregateError([error, second], `${error}, and the clean-up failed too: ${second}`);
  }
}

/** The browser can write the file some time after it has started (DEC-56). */
async function writtenPort(
  profile: string,
  patience: number,
  isGone: () => boolean,
): Promise<number> {
  const end = performance.now() + patience;
  while (performance.now() < end) {
    const port = readPort(path.join(profile, 'DevToolsActivePort'));
    if (port !== undefined) {
      return port;
    }
    if (isGone()) {
      throw new Error('The browser ended before it wrote a port for Lighthouse');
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
