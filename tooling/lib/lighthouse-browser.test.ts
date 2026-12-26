import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lighthouseSettings } from './lighthouse.ts';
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
  vi.restoreAllMocks();
  rmSync(parent, { recursive: true, force: true });
});

/** A browser that writes each text into the file with the port, 100 ms after the one before. */
function browserThatWrites(...texts: readonly string[]) {
  const close = vi.fn(async () => undefined);
  const events = new EventEmitter<{ close: [] }>();
  const launch = async (profile: string) => {
    for (const [index, text] of texts.entries()) {
      setTimeout(() => {
        writeFileSync(path.join(profile, 'DevToolsActivePort'), text);
      }, 100 * index);
    }
    return { close, once: events.once.bind(events) };
  };
  return { launch, close, events };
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

  it('waits as long as the setting says, and no longer', async () => {
    let now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    const outcome = vi.fn();
    const { launch } = browserThatWrites();
    const started = startBrowser(launch).catch(outcome);
    await vi.waitFor(() => expect(clock).toHaveBeenCalled());
    now = lighthouseSettings.millisecondsForPort - 1;
    // Real time, enough for a few looks at the file.
    await sleep(200);
    expect(outcome).not.toHaveBeenCalled();
    now = lighthouseSettings.millisecondsForPort;
    await started;
    expect(outcome).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('within 30000 ms') }),
    );
  });

  it('says so and closes the browser when no port is written', async () => {
    const { launch, close } = browserThatWrites();
    await expect(startBrowser(launch, 200)).rejects.toThrow('wrote no port for Lighthouse');
    expect(close).toHaveBeenCalledOnce();
    expect(readdirSync(parent)).toEqual([]);
  });

  it('reports both errors and removes the folder when the browser cannot be closed either', async () => {
    const { launch, close } = browserThatWrites();
    close.mockRejectedValue(new Error('not closed'));
    await expect(startBrowser(launch, 200)).rejects.toMatchObject({
      message: expect.stringMatching(/wrote no port for Lighthouse.+not closed/),
      errors: [
        expect.objectContaining({ message: expect.stringContaining('wrote no port') }),
        expect.objectContaining({ message: 'not closed' }),
      ],
    });
    expect(readdirSync(parent)).toEqual([]);
  });

  it('does not wait for a browser that has ended', async () => {
    const { launch, close, events } = browserThatWrites();
    setTimeout(() => events.emit('close'), 100);
    await expect(startBrowser(launch, 4000)).rejects.toThrow('The browser ended before');
    expect(close).toHaveBeenCalledOnce();
    expect(readdirSync(parent)).toEqual([]);
  });

  it('does not wait when the file is there and cannot be read', async () => {
    const { launch } = browserThatWrites();
    const launchWithFolder = (profile: string) => {
      mkdirSync(path.join(profile, 'DevToolsActivePort'));
      return launch(profile);
    };
    await expect(startBrowser(launchWithFolder, 200)).rejects.toThrow('EISDIR');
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
