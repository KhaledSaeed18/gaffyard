#!/bin/sh
# sh variants/workspace/apply.sh <name> — pnpm workspace in spikes/.work-<name>: apps/web (this app) + packages/ui-probe.
H="$(cd "$(dirname "$0")" && pwd)"; C="$H/../.."; W="$C/../.work-$1"
rm -rf "$W"; mkdir -p "$W/apps/web"
for f in checks messages src next.config.ts package.json postcss.config.cjs stylex-loader.cjs stylex.next.cjs stylex.options.cjs tsconfig.json variants; do cp -R "$C/$f" "$W/apps/web/"; done
rm -rf "$W/apps/web/variants/workspace"; cp -R "$H/packages" "$W/"; cp -R "$H/web/." "$W/apps/web/"
sed 's/^packages: \[\]/packages:\n  - "apps\/*"\n  - "packages\/*"/' "$C/pnpm-workspace.yaml" > "$W/pnpm-workspace.yaml"
printf '{ "name": "ws-probe", "private": true, "packageManager": "pnpm@12.30.1" }\n' > "$W/package.json"
cd "$W/apps/web" || exit 1
node -e 'const fs=require("fs");const p=JSON.parse(fs.readFileSync("package.json"));p.dependencies["@gaffyard/ui-probe"]="workspace:*";fs.writeFileSync("package.json",JSON.stringify(p,null,2))'
sed -i '' 's#turbopack: { root: __dirname }#turbopack: { root: require("node:path").join(__dirname, "../..") }#' next.config.ts
cd ../.. && pnpm install --prefer-offline 2>&1 | tail -4
