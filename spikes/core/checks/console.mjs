// Every route in both locales: HTTP status, console errors and warnings, page errors.
import { launch, open } from "./browser.mjs";

const browser = await launch();
for (const locale of ["en", "ar"])
  for (const route of ["", "/dashboard", "/kanban", "/playground", "/themes", "/override", "/collision"]) {
    const { context, status, problems } = await open(browser, `/${locale}${route}`);
    console.log(status, `/${locale}${route}`, problems.length ? problems : "clean");
    await context.close();
  }
await browser.close();
