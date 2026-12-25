import { spawn } from 'node:child_process';

export interface ProductionServer {
  /** The body of a successful response. A redirect or an error status throws. */
  readonly read: (url: string) => Promise<Uint8Array>;
  readonly stop: () => void;
}

const millisecondsToStart = 30_000;
const millisecondsToAnswer = 10_000;

/**
 * Runs `next start` for the build in the current folder. It is for files such as stylesheets: the pages
 * do not work on this host name (DEC-34).
 */
export async function startProductionServer(): Promise<ProductionServer> {
  // With port 0 the system picks a free one. The address in the output is that of this server, so no
  // other one on the machine can answer in its place.
  const server = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '0'],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  );
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  const timer = setTimeout(
    () => reject(new Error('next start printed no address in time')),
    millisecondsToStart,
  );
  let output = '';
  server.stdout.on('data', (text) => {
    output += text;
    const address = /http:\/\/127\.0\.0\.1:\d+(?=\s)/.exec(output)?.[0];
    if (address) {
      resolve(address);
    }
  });
  server.on('error', reject);
  server.on('exit', (code) => reject(new Error(`next start ended with exit code ${code}`)));
  try {
    const origin = await promise;
    return { read: (url) => read(new URL(url, origin)), stop: () => server.kill() };
  } catch (error) {
    server.kill();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function read(url: URL): Promise<Uint8Array> {
  const signal = AbortSignal.timeout(millisecondsToAnswer);
  try {
    return await download(url, signal);
  } catch (error) {
    if (signal.aborted) {
      throw new Error(`${url.pathname} got no answer within ${millisecondsToAnswer} ms`);
    }
    throw error;
  }
}

async function download(url: URL, signal: AbortSignal): Promise<Uint8Array> {
  const response = await fetch(url, { redirect: 'error', signal });
  if (!response.ok) {
    throw new Error(`${url.pathname} answers with status ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}
