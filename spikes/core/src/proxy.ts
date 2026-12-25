import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { ACCENT_COOKIE, encodeLook, MODE_COOKIE, parseAccent, parseMode } from "./shared/preferences";

const handleLocale = createMiddleware(routing);

/**
 * Locale routing, then an internal rewrite `/en/x` -> `/dark/en/x`. The look becomes a root param, so the
 * server renders the right `<html data-theme>` while every look keeps its own static shell.
 */
export default function proxy(request: NextRequest) {
  const response = handleLocale(request);
  if (response.headers.has("location")) return response;
  const look = encodeLook({
    mode: parseMode(request.cookies.get(MODE_COOKIE)?.value),
    accent: parseAccent(decodeURIComponent(request.cookies.get(ACCENT_COOKIE)?.value ?? "")),
  });
  const url = new URL(response.headers.get("x-middleware-rewrite") ?? request.url);
  url.pathname = `/${look}${url.pathname}`;
  response.headers.delete("x-middleware-next");
  response.headers.set("x-middleware-rewrite", url.toString());
  return response;
}

export const config = { matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)" };
