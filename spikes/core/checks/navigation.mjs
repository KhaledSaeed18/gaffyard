// After a client-side mode switch, does in-app navigation keep the app alive and the mode correct?
import { launch, open } from "./browser.mjs";

const browser = await launch();
for (const switchMode of [false, true]) {
  const { context, page, problems } = await open(browser, "/en", { colorScheme: "light" });
  const documents = [];
  page.on("request", (r) => r.isNavigationRequest() && documents.push(new URL(r.url()).pathname));
  await page.evaluate(() => (window.__alive = true));
  await page.getByRole("link", { name: "Themes" }).click();
  await page.getByTestId("state").waitFor();
  if (switchMode) await page.getByRole("button", { name: "mode dark" }).click();
  await page.waitForTimeout(300);
  await page.goBack();
  await page.getByRole("link", { name: "Playground" }).click();
  await page.getByTestId("open").waitFor();
  await page.waitForTimeout(500);
  const state = await page.evaluate(() => ({ alive: window.__alive === true, theme: document.documentElement.dataset.theme ?? "-", scheme: getComputedStyle(document.querySelector("[data-testid=echo]")).colorScheme }));
  console.log(`switchMode=${switchMode}`, page.url(), JSON.stringify(state), "document requests:", documents, "problems", problems);
  await context.close();
}
await browser.close();
