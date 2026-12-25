import type { Plugin } from 'vitest/config';
import { pagePictures } from './settings.ts';

/**
 * `--update` reaches a suite from anywhere, for example with `turbo run test -- -u`. Pictures change
 * only with `pnpm pictures:update`, whose scripts set this variable.
 */
export function refuseUnaskedUpdate(
  update: string,
  { UPDATE_PICTURES }: Readonly<Record<string, string | undefined>> = process.env,
): void {
  if (update !== 'none' && UPDATE_PICTURES !== '1') {
    throw new Error(
      `Pictures change only with "pnpm pictures:update" (doc 05, section 8), not with the option "${update}"`,
    );
  }
}

export function guardPictures(): Plugin {
  return {
    name: 'gaffyard:guard-pictures',
    configureVitest({ vitest }) {
      refuseUnaskedUpdate(vitest.config.snapshotOptions.updateSnapshot);
    },
  };
}

/**
 * Pictures of pages without a comparison. Only a run of all tests has to compare all: its command is
 * `playwright test` and nothing more.
 */
export function uncomparedPictures(
  compared: ReadonlySet<string>,
  args: readonly string[],
): string[] {
  const isWholeSuite = args.length === 1 && args[0] === 'test';
  return isWholeSuite
    ? pagePictures.map(({ name }) => name).filter((name) => !compared.has(name))
    : [];
}
