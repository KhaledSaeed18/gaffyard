import { generateThemeCSS } from "@astryxdesign/core/theme";
import type { NextRequest } from "next/server";
import { parseAccent } from "@/shared/preferences";
import { tenantTheme } from "@/shared/tenant-theme";

/** Runtime tenant theme as a cacheable stylesheet, so its ~218 KB (11 KB gzip) is not inlined in every page. */
export async function GET(_request: NextRequest, context: RouteContext<"/api/tenant-theme/[accent]">) {
  const accent = parseAccent(`#${(await context.params).accent}`);
  if (accent === null) return new Response("Not found", { status: 404 });
  const { prose, component } = generateThemeCSS(tenantTheme(accent));
  const css = `@layer reset, astryx-base, astryx-theme;@layer reset{${prose}}@layer astryx-theme{${component}}`;
  return new Response(css, {
    headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" },
  });
}
