// First-load JS and CSS per route, from the tags in the server HTML and the files on disk.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const base = "http://localhost:3100";
const kb = (n) => `${(n / 1024).toFixed(1)}`;
const size = (path) => {
  const file = readFileSync(`.next${path.split("?")[0].replace("/_next", "")}`);
  return [file.length, gzipSync(file).length];
};
const sum = (paths) => [...new Set(paths)].map(size).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
console.log("route | js kB (gzip) | css kB (gzip) | html kB (gzip)");
const seen = new Map();
for (const route of ["", "/dashboard", "/kanban", "/playground", "/themes", "/override"]) {
  const html = await (await fetch(`${base}/en${route}`)).text();
  const js = [...html.matchAll(/<script[^>]*src="([^"]+)"[^>]*>/g)].filter((m) => !m[0].includes("noModule")).map((m) => m[1]);
  const css = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  for (const file of css) seen.set(file, size(file));
  const [j, c, h] = [sum(js), sum(css), [html.length, gzipSync(html).length]];
  console.log(`/en${route} | ${kb(j[0])} (${kb(j[1])}) | ${kb(c[0])} (${kb(c[1])}) | ${kb(h[0])} (${kb(h[1])})`);
}
for (const [file, [raw, gz]] of seen) {
  const text = readFileSync(`.next${file.replace("/_next", "")}`, "utf8");
  const names = [...text.matchAll(/\[data-astryx-theme="?([a-z]+)/g)].map((m) => m[1]);
  console.log(file, kb(raw), `(${kb(gz)})`, [...new Set(names)].join(",") || "-", text.includes("@font-face") ? "font-face" : "", text.includes("@layer astryx-base{") ? "astryx-base" : "", text.includes("app.priority") ? "app-stylex" : "");
}
