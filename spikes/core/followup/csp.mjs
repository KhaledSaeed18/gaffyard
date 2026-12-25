// Enforces three script policies on the built page and reports what is blocked and whether the page hydrates.
import { createHash } from "node:crypto";
import { BASE, launch } from "../checks/browser.mjs";
const html = await (await fetch(`${BASE}/en/themes`)).text();
const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const hash = (s) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;
const theme = inline.find((s) => s.includes("gy-mode="));
console.log("inline scripts in the static HTML:", inline.length, "theme script hash:", hash(theme));
const other = await (await fetch(`${BASE}/ar/dashboard`)).text();
const otherInline = [...other.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const known = new Set(inline);
console.log("of /ar/dashboard's", otherInline.length, "inline scripts,", otherInline.filter((s) => known.has(s)).length, "are the same text as here; theme script shared:", otherInline.includes(theme));
const b = await launch();
for (const [name, src] of [["theme hash only", `'self' ${hash(theme)}`], ["hash of every inline script on this page", `'self' ${inline.map(hash).join(" ")}`], ["'unsafe-inline'", "'self' 'unsafe-inline'"]]) {
  const c = await b.newContext({ colorScheme: "light" }); await c.addCookies([{ name: "gy-mode", value: "dark", url: BASE }]);
  const p = await c.newPage(); let blocked = 0, errors = 0;
  p.on("console", (m) => { if (/Content Security Policy/.test(m.text())) blocked++; else if (m.type() === "error") errors++; });
  p.on("pageerror", () => errors++);
  await p.route(`${BASE}/en/themes`, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, headers: { ...res.headers(), "content-security-policy": `script-src ${src}` } }); });
  await p.goto(`${BASE}/en/themes`); await p.waitForTimeout(1500);
  const s = await p.evaluate(() => ({ attr: document.documentElement.dataset.theme ?? "-", hydrated: Object.keys(document.querySelector("[data-testid=state]")).some((k) => k.startsWith("__react")) }));
  console.log(name.padEnd(42), "policy bytes", src.length, "blocked", blocked, "other errors", errors, JSON.stringify(s));
  await c.close();
}
await b.close();
