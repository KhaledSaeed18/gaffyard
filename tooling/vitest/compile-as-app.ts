import type { Plugin } from 'vitest/config';

interface SourceMap {
  version: number;
  sources: string[];
  names: string[];
  mappings: string;
}

/** What is used of Babel. The root does not depend on it, so the package that is tested passes it in. */
type Transform<PluginItem> = (
  code: string,
  options: {
    filename: string;
    babelrc: false;
    configFile: false;
    sourceMaps: true;
    parserOpts: { plugins: ('typescript' | 'jsx')[] };
    plugins: PluginItem[];
  },
) => Promise<{ code?: string | null | undefined; map?: SourceMap | null | undefined } | null>;

interface CompileOptions<PluginItem> {
  /** `transformAsync` of Babel. */
  readonly transform: Transform<PluginItem>;
  /** The React Compiler, then StyleX with `stylexBabelOptions`. */
  readonly plugins: PluginItem[];
  /** Which modules, by their absolute path. */
  readonly include: RegExp;
}

/**
 * Compiles as the app does: with the React Compiler, because a component that only works without it is
 * broken in the app, and with StyleX.
 */
export function compileAsApp<PluginItem>({
  transform,
  plugins,
  include,
}: CompileOptions<PluginItem>): Plugin {
  return {
    name: 'gaffyard:compile-as-app',
    enforce: 'pre',
    async transform(code, id) {
      if (!include.test(id)) {
        return null;
      }
      const result = await transform(code, {
        filename: id,
        babelrc: false,
        configFile: false,
        sourceMaps: true,
        parserOpts: { plugins: ['typescript', 'jsx'] },
        plugins,
      });
      return result?.code ? { code: result.code, map: result.map ?? null } : null;
    },
  };
}
