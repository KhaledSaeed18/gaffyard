// Proves app StyleX renders and outranks Astryx defaults without !important.
import { launch, open } from "./browser.mjs";

const prefix = process.env.PREFIX ?? "";
const shots = process.env.SHOTS;
const browser = await launch();
const css = (page, testid, props) =>
  page.getByTestId(testid).evaluate((el, names) => Object.fromEntries(names.map((n) => [n, getComputedStyle(el)[n]])), props);

const over = await open(browser, `${prefix}/override`);
const props = ["borderRadius", "backgroundColor", "paddingInlineStart", "marginTop"];
console.log("override", over.status);
for (const id of ["default", "overridden", "card"]) console.log(" ", id, JSON.stringify(await css(over.page, id, props)));
console.log("  classes", await over.page.getByTestId("overridden").getAttribute("class"));
console.log("  problems", over.problems);

const kanban = await open(browser, `${prefix}/kanban`);
const board = await kanban.page.evaluate(() => {
  const row = [...document.querySelectorAll("main *, body *")].find((e) => getComputedStyle(e).overflowX === "auto" && e.children.length > 2);
  return row && { flexDirection: getComputedStyle(row).flexDirection, columns: row.children.length, width: row.clientWidth };
});
console.log("kanban", kanban.status, "board", JSON.stringify(board), "problems", kanban.problems);
if (shots) await kanban.page.screenshot({ path: `${shots}-kanban.png` });
await browser.close();
