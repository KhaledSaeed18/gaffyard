// Matched rules + computed background of the plain and overridden Buttons, by cascade layer.
import { launch, open } from "../checks/browser.mjs";
const b = await launch();
const { page, context } = await open(b, `${process.env.PREFIX ?? "/en"}/override`);
const cdp = await context.newCDPSession(page);
await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
const { root } = await cdp.send("DOM.getDocument");
for (const id of (process.env.IDS ?? "default,overridden,destructive,destructive-overridden").split(",")) {
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-testid="${id}"]` });
  const { matchedCSSRules } = await cdp.send("CSS.getMatchedStylesForNode", { nodeId });
  console.log(`# ${id}  computed`, await page.getByTestId(id).evaluate((e) => getComputedStyle(e).backgroundColor));
  for (const { rule } of matchedCSSRules) {
    const d = rule.style.cssProperties.find((p) => p.name === "background-color" && p.text);
    if (d) console.log("  ", (rule.layers ?? []).map((l) => l.text).reverse().join(".").padEnd(16), "|", rule.selectorList.text.slice(0, 60).padEnd(60), "|", d.value);
  }
}
await b.close();
