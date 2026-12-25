const babel = require("@babel/core");
const stylexPlugin = require("@stylexjs/babel-plugin");

/** Compiles StyleX in the few files that import it; SWC handles everything else. Delete when `withStylex` is released. */
module.exports = function stylexLoader(source, inputSourceMap) {
  if (!source.includes("@stylexjs/stylex")) return this.callback(null, source, inputSourceMap);
  const result = babel.transformSync(source, {
    filename: this.resourcePath,
    babelrc: false,
    configFile: false,
    sourceMaps: true,
    inputSourceMap: inputSourceMap || undefined,
    parserOpts: { plugins: this.resourcePath.endsWith(".ts") ? ["typescript"] : ["typescript", "jsx"] },
    plugins: [[stylexPlugin, this.getOptions()]],
  });
  this.callback(null, result.code, result.map ?? undefined);
};
