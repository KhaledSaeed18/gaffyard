import { type NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { tenantFromHost } from "./shared/tenants";

const handleLocale = createMiddleware(routing);

/**
 * `acme.example.com/en/x` -> `/acme/en/x`, with the public API only. The host is part of every shared cache's key, so
 * unlike a cookie-based rewrite this cannot serve one visitor's variant to another.
 */
export default function proxy(request: NextRequest) {
  const localized = handleLocale(request);
  if (localized.headers.has("location")) return localized;
  const url = request.nextUrl.clone();
  url.pathname = `/${tenantFromHost(request.headers.get("host"))}${url.pathname}`;
  const response = NextResponse.rewrite(url);
  const link = localized.headers.get("link");
  if (link) response.headers.set("link", link);
  for (const cookie of localized.cookies.getAll()) response.cookies.set(cookie);
  return response;
}

export const config = { matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)" };
