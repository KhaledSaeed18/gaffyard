import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startBrowser } from './lighthouse-browser.ts';
import { temporaryFolder } from './temporary-folder.ts';

const complete = '45678\n/devtools/browser/some-id';
let parent = '';

beforeEach(() => {
  parent = temporaryFolder('browser');
  vi.stubEnv('TMPDIR', parent);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(parent, { recursive: true, force: true });
});

/** A browser that writes each text into the file with the port, 100 ms after the one before. */
function browserThatWrites(...texts: readonly string[]) {
  const close = vi.fn(async () => undefined);
  const launch = async (profile: string) => {
    for (const [index, text] of texts.entries()) {
      setTimeout(() => {
        writeFileSync(path.join(profile, 'DevToolsActivePort'), text);
      }, 100 * index);
    }
    return { close };
  };
  return { launch, close };
}

describe('startBrowser', () => {
  it('waits for a file that is written after the start', async () => {
    const { launch, close } = browserThatWrites('', '456', complete);
    const browser = await startBrowser(launch, 5000);
    expect(browser.port).toBe(45678);
    expect(close).not.toHaveBeenCalled();
    await browser.stop();
    expect(close).toHaveBeenCalledOnce();
    expect(readdirSync(parent)).toEqual([]);
  });

  it('says so and closes the browser when no port is written', async () => {
    const { launch, close } = browserThatWrites();
    await expect(startBrowser(launch, 200)).rejects.toThrow('wrote no port for Lighthouse');
    expect(close).toHaveBeenCalledOnce();
    expect(readdirSync(parent)).toEqual([]);
  });

  it('leaves no folder when the browser does not start', async () => {
    let profile = '';
    const launch = (folder: string) => {
      profile = folder;
      return Promise.reject(new Error('no browser'));
    };
    await expect(startBrowser(launch)).rejects.toThrow('no browser');
    expect(profile).toContain(parent);
    expect(existsSync(profile)).toBe(false);
  });
});
