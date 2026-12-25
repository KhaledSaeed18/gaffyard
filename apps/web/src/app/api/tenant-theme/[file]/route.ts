import { currentTenantCss } from '@/shared/tenant/tenant-theme.server';

/**
 * For the current name, which has a hash of the content. A CDN such as Vercel's keeps the response of a
 * function only with `s-maxage`.
 */
const forever = 'public, max-age=31536000, s-maxage=31536000, immutable';

/**
 * Without `generateStaticParams` on purpose: with it, Next.js stores the response for every name that
 * anyone asks for, also a 404, on disk and for a year in shared caches (DEC-36).
 *
 * An old name of a tenant gets the current CSS: HTML from before a change of the accent or a deployment
 * still has it. That is no redirect, because during a deployment an old and a new server would send the
 * browser back and forth.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<'/api/tenant-theme/[file]'>,
): Promise<Response> {
  const { file } = await params;
  const current = await currentTenantCss(file);
  if (!current) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  return new Response(current.css, {
    headers: {
      'Content-Type': 'text/css; charset=utf-8',
      'Cache-Control': current.fileName === file ? forever : 'no-store',
    },
  });
}
