import "server-only";
import { createHash } from "node:crypto";
import { generateThemeCSS } from "@astryxdesign/core/theme";
import { cacheLife } from "next/cache";
import { gaffyardTheme } from "@/themes/gaffyard/gaffyard.js";
import appPackage from "../../package.json";
import { tenantTheme } from "./tenant-theme";

/** Everything the CSS depends on (Core does not export its package.json, so the exact pin is read), so an Astryx upgrade or a brand theme change gives a new URL. */
export function tenantThemeFile(accent: string): string {
  const hash = createHash("sha256").update(JSON.stringify([accent, appPackage.dependencies["@astryxdesign/core"], gaffyardTheme])).digest("hex");
  return `${accent.slice(1).toLowerCase()}-${hash.slice(0, 12)}.css`;
}

export async function tenantCss(accent: string): Promise<string> {
  "use cache";
  cacheLife("max");
  console.log("GENERATE", accent);
  const { prose, component } = generateThemeCSS(tenantTheme(accent));
  return `@layer reset, astryx-base, astryx-theme;@layer reset{${prose}}@layer astryx-theme{${component}}`;
}
