import { readFileSync, writeFileSync } from "node:fs";
import { launch, open } from "../checks/browser.mjs";
const f = process.argv[2]; const b = await launch(); const { page } = await open(b, "/en/override");
const v = () => page.getByTestId("overridden").evaluate((e) => getComputedStyle(e).borderRadius); const before = await v();
writeFileSync(f, readFileSync(f, "utf8").replace("13px", "17px")); const t = Date.now(); while ((await v()) !== "17px" && Date.now() - t < 6000) await page.waitForTimeout(20);
console.log("defineConsts edit:", before, "->", await v(), `${Date.now() - t} ms`); await b.close();
