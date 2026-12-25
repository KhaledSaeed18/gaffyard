import { type NextRequest, NextResponse } from 'next/server';
import { serverEnv } from './env.server';
import { appLocale, isAppLocale } from './shared/i18n/locales';
import { tenantForHost } from './shared/tenant/tenants';

/**
 * Rewrites `/en/gear` on the host of a tenant to `/<tenant>/en/gear`, the route in `app/[tenant]`.
 * The host is part of the key of every shared cache, so one URL never has the pages of two tenants
 * (DEC-21). A path without a locale is redirected to the same path with one.
 *
 * This is NOT a security boundary. Anyone can send any `Host` header, and requests the matcher leaves
 * out do not come through here. The tenant found here selects a look and nothing else: the API takes
 * the tenant from the session and checks every permission itself (doc 03, sections 6 and 7).
 */
export function proxy(request: NextRequest): NextResponse {
  const tenant = tenantForHost(request.headers.get('host'), serverEnv.DEFAULT_TENANT);
  const url = request.nextUrl.clone();
  const [, firstSegment = ''] = url.pathname.split('/');
  if (!isAppLocale(firstSegment)) {
    const rest = url.pathname === '/' ? '' : url.pathname;
    url.pathname = `/${appLocale(tenant.defaultLocale)}${rest}`;
    return NextResponse.redirect(url);
  }
  url.pathname = `/${tenant.slug}${url.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Not for a tenant: files and internals of Next.js, and route handlers, among them the tenant
  // stylesheet, whose URL names the tenant. Next.js reads this at build time, so it is one literal.
  matcher: '/((?!_next/|api/|favicon\\.ico$).*)',
};
