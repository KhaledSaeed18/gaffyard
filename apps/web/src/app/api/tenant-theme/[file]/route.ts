import { currentTenantCss } from '@/shared/tenant/tenant-theme.server';

/**
 * Without `generateStaticParams` on purpose: with it, Next.js stores the response for every name that
 * anyone asks for, also a 404, on disk and for a year in shared caches (DEC-36).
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
  if (current.fileName !== file) {
    // HTML from before a change of the accent or a deployment still has the old name.
    return new Response(null, {
      status: 307,
      headers: { Location: `/api/tenant-theme/${current.fileName}`, 'Cache-Control': 'no-store' },
    });
  }
  return new Response(current.css, {
    headers: {
      'Content-Type': 'text/css; charset=utf-8',
      // The name of the file has a hash of its content.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
