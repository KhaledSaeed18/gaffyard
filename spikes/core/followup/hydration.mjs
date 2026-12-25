// Console problems on a hard load with the dark cookie (hydration mismatches are reported in dev).
import { BASE, launch } from "../checks/browser.mjs";
const b = await launch();
for (const mode of ["dark", "light"]) { const c = await b.newContext({ colorScheme: "light" }); await c.addCookies([{ name: "gy-mode", value: mode, url: BASE }]); const p = await c.newPage(); const out = []; p.on("console", (m) => ["error", "warning"].includes(m.type()) && out.push(m.text().slice(0, 900))); p.on("pageerror", (e) => out.push(e.message.slice(0, 500))); for (const r of ["/en/themes", "/ar/dashboard"]) { await p.goto(BASE + r); await p.waitForTimeout(1500); } console.log(mode, out.length ? out : "clean"); await c.close(); }
await b.close();
