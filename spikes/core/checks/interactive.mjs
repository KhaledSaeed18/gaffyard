// Drives Dialog, TextInput and Table sorting; prints what the user would see.
import { launch, open } from "./browser.mjs";

const browser = await launch();
const { page, problems, status } = await open(browser, `${process.env.PREFIX ?? ""}/playground`);
console.log("status", status, "stylex outline", await page.getByTestId("open").evaluate((e) => getComputedStyle(e).outlineWidth));
await page.getByRole("textbox").first().fill("Gaffer");
console.log("controlled input ->", await page.getByTestId("echo").innerText());
await page.getByTestId("open").click();
const dialog = page.getByRole("dialog");
await dialog.waitFor({ state: "visible" });
console.log("dialog open ->", (await dialog.innerText()).replace(/\n+/g, " | "));
await page.keyboard.press("Escape");
await dialog.waitFor({ state: "hidden" });
console.log("dialog closed via Escape");
const names = () => page.locator("tbody tr td:first-child").allInnerTexts();
console.log("rows initial", await names());
const sortButton = page.locator("thead button").nth(1);
await sortButton.click();
console.log("rows rate asc", await names(), await page.locator("thead th").nth(1).getAttribute("aria-sort"));
await sortButton.click();
console.log("rows rate desc", await names(), await page.locator("thead th").nth(1).getAttribute("aria-sort"));
console.log("problems", problems);
await browser.close();
