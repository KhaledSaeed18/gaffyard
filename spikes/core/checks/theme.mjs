// First paint without scripts, hydration, runtime switches and tenant accents.
import { launch, open } from "./browser.mjs";

const browser = await launch();
const cookie = (name, value) => ({ name, value, url: "http://localhost:3100" });
const look = (page) =>
  page.evaluate(() => {
    const button = getComputedStyle(document.querySelector("[data-testid=primary]"));
    const probe = document.querySelector("[data-testid=state]");
    const h = document.documentElement;
    return { html: h.dataset.theme ?? "-", scheme: getComputedStyle(h).colorScheme, theme: probe.closest("[data-astryx-theme]").dataset.astryxTheme, buttonBg: button.backgroundColor, text: getComputedStyle(probe).color, state: probe.textContent };
  });
const show = (label, value) => console.log(label.padEnd(34), JSON.stringify(value));

for (const [label, cookies] of [["none", []], ["dark", [cookie("gy-mode", "dark")]], ["dark+accent", [cookie("gy-mode", "dark"), cookie("gy-accent", "#5b3cc4")]]]) {
  for (const javaScriptEnabled of [false, true]) {
    const context = await browser.newContext({ javaScriptEnabled, colorScheme: "light" });
    await context.addCookies(cookies);
    const page = await context.newPage();
    const problems = [];
    page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text().slice(0, 300)));
    page.on("pageerror", (e) => problems.push(e.message.slice(0, 300)));
    await page.goto("http://localhost:3100/en/themes", { waitUntil: "load" });
    await page.waitForTimeout(1000);
    // page.evaluate still works with page scripts disabled
    show(`cookie=${label} js=${javaScriptEnabled}`, await look(page));
    if (problems.length) console.log("   problems", problems);
    await context.close();
  }
}

const { context, page, problems } = await open(browser, "/en/themes", { colorScheme: "light" });
for (const name of ["mode dark", "theme stone", "theme neutral", "theme gaffyard", "accent violet", "accent green", "mode light", "accent none", "mode system"]) {
  const t = Date.now();
  await page.getByRole("button", { name }).click();
  await page.waitForTimeout(400);
  show(`click ${name}`, await look(page));
}
await page.getByRole("button", { name: "mode dark" }).click();
await page.getByRole("button", { name: "accent violet" }).click();
show("cookies", (await context.cookies()).filter((c) => c.name.startsWith("gy-")).map((c) => `${c.name}=${c.value}`));
await page.reload();
await page.waitForTimeout(800);
show("after reload", await look(page));
console.log("problems", problems);
await browser.close();
