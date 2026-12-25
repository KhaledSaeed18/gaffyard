import { readFileSync, writeFileSync } from "node:fs";
import { launch, open } from "../checks/browser.mjs";
const dir = "../.work-ws/packages/ui-probe/src";
const b = await launch(); const { page, problems } = await open(b, "/en/ws"); await page.evaluate(() => (window.__alive = 1));
for (const [f, from, to, prop, want] of [["ProbeCard.tsx", "borderRadius: 5", "borderRadius: 9", "borderRadius", "9px"], ["tokens.stylex.ts", "37px", "41px", "paddingInlineStart", "41px"]]) {
  const p = `${dir}/${f}`, src = readFileSync(p, "utf8"), t = Date.now(); writeFileSync(p, src.replace(from, to));
  const val = () => page.getByTestId("ws-card").first().evaluate((e, x) => getComputedStyle(e)[x], prop);
  while ((await val()) !== want && Date.now() - t < 10000) await page.waitForTimeout(20);
  console.log("package", f, await val(), "want", want, `${Date.now() - t} ms, page kept`, await page.evaluate(() => window.__alive === 1)); writeFileSync(p, src); await page.waitForTimeout(500);
}
console.log("problems", problems); await b.close();
