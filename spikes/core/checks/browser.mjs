import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

/** Launches the already-cached headless Chromium; never downloads a browser. */
export async function launch() {
  const cache = join(homedir(), "Library/Caches/ms-playwright");
  const dir = readdirSync(cache).find((name) => name.startsWith("chromium_headless_shell-"));
  const base = join(cache, dir);
  const sub = readdirSync(base).find((name) => name.startsWith("chrome"));
  const executablePath = ["chrome-headless-shell", "headless_shell"].map((f) => join(base, sub, f)).find(existsSync);
  return chromium.launch({ executablePath });
}

export const BASE = process.env.BASE ?? "http://localhost:3100";

/** Opens a page that records console errors, warnings and page errors. */
export async function open(browser, path, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
  const page = await context.newPage();
  const problems = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(`${m.type()}: ${m.text().slice(0, 600)}`));
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message.slice(0, 600)}`));
  const response = await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  return { context, page, problems, status: response.status() };
}
