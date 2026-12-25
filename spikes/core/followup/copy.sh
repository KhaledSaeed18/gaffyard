#!/bin/sh
# sh followup/copy.sh <name> — throwaway copy of the spike app at spikes/.work-<name> (APFS clone, no extra disk).
cd "$(dirname "$0")/.." || exit 1
W="../.work-$1"; rm -rf "$W"; mkdir "$W"
for f in checks messages src next.config.ts package.json pnpm-lock.yaml pnpm-workspace.yaml postcss.config.cjs stylex-loader.cjs stylex.next.cjs stylex.options.cjs tsconfig.json variants; do cp -R "$f" "$W/"; done
cp -Rc node_modules "$W/node_modules"; ls "$W" | tr '\n' ' '
