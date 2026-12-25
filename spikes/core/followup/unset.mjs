import { launch, open } from "../checks/browser.mjs";
const b = await launch(); const { page } = await open(b, "/en/ws");
console.log("xstyle {backgroundColor: null} on a primary Button ->", await page.getByTestId("unset").evaluate((e) => getComputedStyle(e).backgroundColor)); await b.close();
