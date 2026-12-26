import { type NextRequest, NextResponse } from 'next/server';
import { serverEnv } from './env.server';
import { isLocale } from './shared/i18n/locales';
import { tenantForHost } from './shared/tenant/tenants.server';

/**
 * Rewrites `/en/gear` on the host of a tenant to `/<tenant>/en/gear`, the route in `app/[tenant]`.
 * The host is part of the key of every shared cache, so one URL never has the pages of two tenants
 * (DEC-21). A path without a locale is redirected to the same path with the default one of the tenant,
 * whatever the languages of the browser are, so the answer for a URL is always the same. next-intl has
 * a middleware for this, which is not used: by default it reads `X-Forwarded-Host` and sets a cookie,
 * and it knows nothing of tenants (DEC-38).
 *
 * This is NOT a security boundary. Anyone can send any `Host` header, and requests the matcher leaves
 * out do not come through here. The tenant found here selects a look and nothing else: the API takes
 * the tenant from the session and checks every permission itself (doc 03, sections 6 and 7).
 */
export function proxy(request: NextRequest): NextResponse {
  const tenant = tenantForHost(request.headers.get('host'), serverEnv.DEFAULT_TENANT);
  const url = request.nextUrl.clone();
  if (!isDecodable(url.pathname)) {
    return new NextResponse('Bad request', {
      status: 400,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  const [, firstSegment = ''] = url.pathname.split('/');
  if (!isLocale(firstSegment)) {
    const rest = url.pathname === '/' ? '' : url.pathname;
    url.pathname = `/${tenant.defaultLocale}${rest}`;
    return NextResponse.redirect(url);
  }
  // A language that the tenant does not offer is an unknown page of the site in its own language.
  const site = tenant.locales.includes(firstSegment) ? '' : `/${tenant.defaultLocale}`;
  url.pathname = `/${tenant.slug}${site}${url.pathname}`;
  return NextResponse.rewrite(url);
}

/** A path such as `/en/%zz` is no valid URL. Next.js would answer it with a status of 500. */
function isDecodable(pathname: string): boolean {
  try {
    decodeURIComponent(pathname);
    return true;
  } catch {
    return false;
  }
}

export const config = {
  // Not for a tenant: the files and the image optimiser of Next.js, the worker of the mock API, and route
  // handlers, among them the tenant stylesheet, whose URL names the tenant. Any other path must come
  // through here: past the proxy it would reach `[tenant]/[locale]`, whose 404 Next.js stores for each
  // path (DEC-34).
  // Next.js reads this at build time, so it is one literal.
  matcher: '/((?!_next/static/|_next/image$|api$|api/|favicon\\.ico$|mockServiceWorker\\.js$).*)',
};
