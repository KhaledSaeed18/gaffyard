// Mode toggle, live OS change, soft navigation, back, and a locale switch: cookie, DOM and colours, with no document reload.
import { BASE, launch, open } from "../checks/browser.mjs";
const b = await launch();
const { context, page, problems } = await open(b, "/en/themes", { colorScheme: "light" });
const docs = []; page.on("request", (r) => r.isNavigationRequest() && docs.push(new URL(r.url()).pathname));
await page.evaluate(() => (window.__alive = 1));
const show = async (label) => { await page.waitForTimeout(350); console.log(label.padEnd(26), JSON.stringify({ ...(await page.evaluate(() => { const h = document.documentElement; const s = document.querySelector("[data-testid=state]"); const el = s ?? document.querySelector("[data-astryx-theme]:not(html)"); return { attr: h.dataset.theme ?? "-", lang: h.lang, dir: h.dir, text: getComputedStyle(el).color, bg: getComputedStyle(document.body).backgroundColor, state: s?.textContent, alive: window.__alive === 1 }; })), cookie: (await context.cookies()).filter((c) => c.name === "gy-mode").map((c) => c.value).join() || "-" })); };
await show("initial, OS light");
await page.emulateMedia({ colorScheme: "dark" }); await show("OS switched to dark");
await page.emulateMedia({ colorScheme: "light" }); await show("OS back to light");
await page.getByRole("button", { name: "mode dark" }).click(); await show("click dark");
await page.goBack().catch(() => {}); await page.goto(`${BASE}/en`); await page.evaluate(() => (window.__alive = 1)); docs.length = 0; await show("hard load /en, dark");
await page.getByRole("link", { name: "Themes" }).click(); await page.getByTestId("state").waitFor(); await show("soft nav to themes");
await page.evaluate(() => window.next.router.push("/ar/themes")); await page.waitForFunction(() => document.documentElement.lang === "ar", null, { timeout: 8000 }); await show("router.push /ar/themes");
await page.getByRole("button", { name: "mode system" }).click(); await show("click system");
await page.reload(); await show("reload after system");
console.log("document requests", docs, "problems", problems);
await b.close();
