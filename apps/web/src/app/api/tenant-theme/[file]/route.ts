import { tenants } from '@gaffyard/mock-api/tenants';
import { tenantCssByFileName, tenantTheme } from '@/shared/tenant/tenant-theme.server';

/** The files of known tenants are made at build time, and that of another on its first request. */
export async function generateStaticParams() {
  return await Promise.all(
    tenants.map(async (tenant) => ({ file: (await tenantTheme(tenant)).fileName })),
  );
}

export async function GET(
  _request: Request,
  { params }: RouteContext<'/api/tenant-theme/[file]'>,
): Promise<Response> {
  const css = await tenantCssByFileName((await params).file);
  if (css === undefined) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  return new Response(css, {
    headers: {
      'Content-Type': 'text/css; charset=utf-8',
      // The name of the file has a hash of its content.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
