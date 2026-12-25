// Flash detector. For each cookie/OS combination: every animation frame's computed colours, every data-theme mutation, and the
// corner pixel of every frame Chromium really painted (screencast), with 6x CPU throttling and JavaScript delayed by 800 ms.
import { launch, BASE } from "../checks/browser.mjs";

const route = process.env.ROUTE ?? "/en/themes";
const JS_DELAY = Number(process.env.JS_DELAY ?? 800);
const browser = await launch();
const decoder = await (await browser.newContext()).newPage();
const pixel = (data) => decoder.evaluate(async (d) => {
  const img = new Image(); img.src = `data:image/png;base64,${d}`; await img.decode();
  const c = new OffscreenCanvas(img.width, img.height).getContext("2d"); c.drawImage(img, 0, 0);
  return [...c.getImageData(img.width - 5, img.height - 5, 1, 1).data.slice(0, 3)].join(",");
}, data);
const runs = [["none", "light"], ["none", "dark"], ["dark", "light"], ["light", "dark"], ["dark", "dark"], ["light", "light"]];
let flashes = 0;
for (const [cookie, os] of runs) {
  const context = await browser.newContext({ colorScheme: os, viewport: { width: 900, height: 700 } });
  if (cookie !== "none") await context.addCookies([{ name: "gy-mode", value: cookie, url: BASE }]);
  const page = await context.newPage();
  const problems = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text().slice(0, 400)));
  page.on("pageerror", (e) => problems.push(e.message.slice(0, 400)));
  await page.route("**/*.js*", async (r) => { await new Promise((f) => setTimeout(f, JS_DELAY)); await r.continue(); });
  await page.addInitScript(() => {
    window.__log = []; window.__mut = [];
    new MutationObserver((l) => { for (const m of l) if (m.target === document.documentElement) window.__mut.push(`${Math.round(performance.now())}:${m.oldValue ?? "-"}->${m.target.getAttribute("data-theme") ?? "-"}`); }).observe(document, { attributes: true, attributeOldValue: true, subtree: true, attributeFilter: ["data-theme"] });
    const tick = () => {
      const b = document.querySelector("[data-testid=primary]"); const s = document.querySelector("[data-testid=state]");
      if (b && s) {
        const v = `${getComputedStyle(b).backgroundColor} text ${getComputedStyle(s).color} scheme ${getComputedStyle(s).colorScheme}`;
        if (window.__log.at(-1)?.v !== v) window.__log.push({ t: Math.round(performance.now()), v });
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === "first-contentful-paint") window.__fcp = Math.round(e.startTime); }).observe({ type: "paint", buffered: true });
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  const shots = [];
  cdp.on("Page.screencastFrame", (f) => { shots.push({ d: f.data, t: f.metadata.timestamp }); cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
  await page.goto("data:text/html,<body style=background:rgb(128,0,128)>"); // purple start, so any later white/dark frame is ours
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await page.goto(BASE + route, { waitUntil: "load" });
  await page.waitForFunction(() => Object.keys(document.querySelector("[data-testid=state]")).some((k) => k.startsWith("__react")), null, { timeout: 20000 });
  const hydrated = await page.evaluate(() => Math.round(performance.now()));
  await page.waitForTimeout(1200);
  await cdp.send("Page.stopScreencast");
  const pixels = []; for (const s of shots) { const p = await pixel(s.d); if (pixels.at(-1)?.p !== p) pixels.push({ p, t: Math.round((s.t - shots[0].t) * 1000) }); }
  const r = await page.evaluate(() => ({ log: window.__log, mut: window.__mut, fcp: window.__fcp, state: document.querySelector("[data-testid=state]").textContent, wrapper: document.querySelector("[data-astryx-theme]:not(html)").getAttribute("data-theme") }));
  const flash = r.log.length > 1 || pixels.filter((x) => x.p !== "128,0,128").length > 1; if (flash) flashes++;
  console.log(`cookie=${cookie} os=${os}: FCP ${r.fcp} ms, hydrated by ${hydrated} ms, state ${r.state}, wrapper data-theme=${r.wrapper}\n   computed: ${r.log.map((l) => `@${l.t} ${l.v}`).join("  =>  ")}\n   painted corner pixels over ${shots.length} frames: ${pixels.map((x) => `${x.p}@${x.t}`).join(" => ")}\n   html data-theme mutations: ${r.mut.join(", ") || "none"}\n   ${flash ? "COLOUR CHANGED" : "stable"}; problems ${JSON.stringify(problems)}`);
  await context.close();
}
console.log("runs with a colour change:", flashes, "of", runs.length);
await browser.close();
