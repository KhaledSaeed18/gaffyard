// Workspace package probe: computed styles, winning cascade layers and hydration of @gaffyard/ui-probe inside the app.
import { launch, open } from "../checks/browser.mjs";
const b = await launch();
const { page, context, problems, status } = await open(b, "/en/ws");
const cdp = await context.newCDPSession(page); await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
if (status !== 200 || !(await page.getByTestId("ws-card").count())) { console.log("page failed", status, (await page.locator("body").innerText()).slice(0, 300), problems); await b.close(); process.exit(0); }
const get = (l, p) => l.evaluate((e, p) => Object.fromEntries(p.map((x) => [x, getComputedStyle(e)[x]])), p);
console.log("package card      ", JSON.stringify(await get(page.getByTestId("ws-card").first(), ["paddingInlineStart", "borderRadius"])), "want 37px / 5px");
console.log("  + app xstyle    ", JSON.stringify(await get(page.getByTestId("ws-card").nth(1), ["paddingInlineStart", "borderRadius"])), "want 37px / 23px");
console.log("package button    ", JSON.stringify(await get(page.getByTestId("ws-button").first(), ["backgroundColor"])), "want rgb(12, 34, 56) over Astryx's accent");
console.log("app + package vars", JSON.stringify(await get(page.getByTestId("app-card"), ["marginTop"])), "want 37px");
const { root } = await cdp.send("DOM.getDocument");
for (const [sel, prop] of [['[data-testid="ws-button"]', "background-color"], ['[data-testid="ws-card"]', "border-top-left-radius"]]) {
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: sel });
  const { matchedCSSRules } = await cdp.send("CSS.getMatchedStylesForNode", { nodeId });
  console.log("  ", sel, prop, matchedCSSRules.filter(({ rule }) => rule.style.cssProperties.some((p) => p.name === prop)).map(({ rule }) => `${(rule.layers ?? []).map((l) => l.text).reverse().join(".")} ${rule.selectorList.text.slice(0, 26)}`).join("  <  "));
}
await page.getByTestId("ws-button").first().click();
console.log("click ->", await page.getByTestId("ws-button").first().innerText(), "problems", problems);
await b.close();
