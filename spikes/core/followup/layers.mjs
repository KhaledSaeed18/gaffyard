// Built CSS: @layer order statements, app.priority layer contents, and !important count in app layers.
import { readdirSync, readFileSync } from "node:fs";
const dir = `${process.argv[2] ?? "."}/.next/static/chunks`;
for (const f of readdirSync(dir).filter((f) => f.endsWith(".css"))) {
  const t = readFileSync(`${dir}/${f}`, "utf8");
  const layers = [...t.matchAll(/@layer [^{;]+;/g)].map((m) => m[0]);
  const app = [...t.matchAll(/@layer ((?:app\.)?priority\d+)\{/g)].map((m) => m[1]);
  console.log(f, t.length, "statements", JSON.stringify([...new Set(layers)].slice(0, 6)), "app layers", app.join(" ") || "-");
  if (app.length) console.log("  first 300:", t.slice(0, 300), "\n  !important:", (t.match(/!important/g) ?? []).length);
}
