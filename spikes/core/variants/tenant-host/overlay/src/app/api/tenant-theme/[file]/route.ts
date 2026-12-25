import type { NextRequest } from "next/server";
import { parseAccent } from "@/shared/preferences";
import { tenantCss, tenantThemeFile } from "@/shared/tenant-css";

export async function GET(_request: NextRequest, context: RouteContext<"/api/tenant-theme/[file]">) {
  const { file } = await context.params;
  const accent = parseAccent(`#${file.split("-")[0]}`);
  // Only the current hash is served: an arbitrary URL cannot fill the cache with new variants of one accent.
  if (accent === null || tenantThemeFile(accent) !== file) return new Response("Not found", { status: 404 });
  return new Response(await tenantCss(accent), {
    headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" },
  });
}
