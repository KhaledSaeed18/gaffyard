// Mirroring evidence: the same dashboard and playground elements measured in English and Arabic.
import { launch, open } from "./browser.mjs";

const shots = process.env.SHOTS;
const browser = await launch();
for (const locale of ["en", "ar"]) {
  const { page, problems } = await open(browser, `/${locale}/dashboard`, { colorScheme: "light" });
  const measured = await page.evaluate(() => {
    const box = (el) => { const r = el.getBoundingClientRect(); return `${Math.round(r.left)}-${Math.round(r.right)}`; };
    const h = document.documentElement;
    const cells = [...document.querySelectorAll("thead th")];
    const heading = document.querySelector("h1,h2");
    return { lang: h.lang, dir: h.dir, direction: getComputedStyle(h).direction, viewport: innerWidth, heading: `${heading.textContent} @ ${box(heading)}`, headingAlign: getComputedStyle(heading).textAlign, firstColumn: `${cells[0].textContent} @ ${box(cells[0])}`, lastColumn: `${cells.at(-1).textContent} @ ${box(cells.at(-1))}` };
  });
  console.log(JSON.stringify(measured, null, 1), "problems", problems);
  if (shots) await page.screenshot({ path: `${shots}-dashboard-${locale}.png` });
  const play = await open(browser, `/${locale}/playground`);
  await play.page.getByTestId("open").click();
  await play.page.waitForTimeout(400);
  console.log(locale, "Astryx strings:", await play.page.evaluate(() => [...document.querySelectorAll("dialog button, thead button")].map((b) => b.getAttribute("aria-label") ?? b.textContent)), "problems", play.problems);
}
await browser.close();
