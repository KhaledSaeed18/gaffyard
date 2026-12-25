// Is the kanban template really styled? Prints every horizontal scroller and takes a screenshot (argv[2]).
import { launch, open } from "../checks/browser.mjs";
const b = await launch();
const { page, problems } = await open(b, `${process.env.PREFIX ?? "/en"}/kanban`);
console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => getComputedStyle(e).overflowX === "auto").map((e) => ({ tag: e.tagName, cls: e.className.slice(0, 60), dir: getComputedStyle(e).flexDirection, kids: e.children.length, w: e.clientWidth, h: e.clientHeight }))), null, 1));
console.log(JSON.stringify(await page.evaluate(() => { const app = [...document.querySelectorAll("body *")].filter((e) => typeof e.className === "string" && /(^| )[gp][0-9a-z]{5,}( |$)/.test(e.className)); return { appStyled: app.length, sample: app.slice(0, 4).map((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return { cls: e.className.split(" ").filter((x) => /^[gp][0-9a-z]{5,}$/.test(x)).join(" "), box: [r.width, r.height].map(Math.round), display: c.display, minHeight: c.minHeight, padding: c.padding }; }) }; }), null, 1));
if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
console.log("problems", problems);
await b.close();
