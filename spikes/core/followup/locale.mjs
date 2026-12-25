// Which locale / catalog-key pairs give Arabic Astryx strings? Server-rendered, no browser.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { Pagination } from "@astryxdesign/core/Pagination";
import arSA from "@astryxdesign/core/locales/ar-SA.generated.js";
for (const [locale, key] of [["ar", "ar-SA"], ["ar", "ar"], ["ar-SA", "ar-SA"], ["ar-EG", "ar"], ["ar-SA", "ar"]]) {
  const warn = []; const orig = console.warn; console.warn = (...a) => warn.push(a.join(" ").slice(0, 160)); const oe = console.error; console.error = console.warn;
  const html = renderToStaticMarkup(h(InternationalizationProvider, { locale, messages: { [key]: arSA } }, h(Pagination, { page: 1, totalPages: 5, onChange() {} })));
  console.warn = orig; console.error = oe;
  console.log(`locale=${locale} key=${key} ->`, [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]).slice(-1)[0], "| warnings:", warn.length ? warn : "none");
}
