// Dev hot reload of (1) a stylex.create edit and (2) a defineVars edit in *.stylex.ts. Restores both files.
import { readFileSync, writeFileSync } from "node:fs";
import { launch, open } from "../checks/browser.mjs";
const page1 = process.env.PAGE_FILE ?? "src/app/[look]/[locale]/override/page.tsx";
const vars = process.env.VARS_FILE ?? "src/shared/probe.stylex.ts";
const orig = [readFileSync(page1, "utf8"), readFileSync(vars, "utf8")];
const b = await launch();
const { page, problems } = await open(b, `${process.env.PREFIX ?? "/en"}/override`);
await page.evaluate(() => (window.__alive = true));
const val = (id, p) => page.getByTestId(id).evaluate((e, p) => getComputedStyle(e)[p], p);
async function edit(file, from, to, id, prop, want) {
  const src = readFileSync(file, "utf8");
  if (!src.includes(from)) throw new Error("pattern missing");
  const before = await val(id, prop);
  const t = Date.now();
  writeFileSync(file, src.replace(from, to));
  while ((await val(id, prop)) !== want && Date.now() - t < 15000) await page.waitForTimeout(20);
  console.log(file.split("/").at(-2) + "/" + file.split("/").at(-1), `${prop}: ${before} -> ${await val(id, prop)} (want ${want}) in ${Date.now() - t} ms, page kept: ${await page.evaluate(() => window.__alive === true)}`);
}
try {
  await edit(page1, "borderRadius: 3", "borderRadius: 21", "overridden", "borderRadius", "21px");
  await edit(page1, "borderRadius: 21", "borderRadius: 21, letterSpacing: 5", "overridden", "letterSpacing", "5px");
  await edit(vars, "33px", "44px", "card", "marginTop", "44px");
} finally { writeFileSync(page1, orig[0]); writeFileSync(vars, orig[1]); }
console.log("problems", problems);
await b.close();
