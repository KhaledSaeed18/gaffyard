/**
 * Every path below `/api/` without a route of its own. Without this file it would reach the page
 * `[tenant]/[locale]`, whose 404 Next.js stores for each path (DEC-34). For the same reason there is
 * no `generateStaticParams` here. M0 PR 4 replaces the text with the problem details of the API.
 */
async function notFound(
  _request: Request,
  { params }: RouteContext<'/api/[...path]'>,
): Promise<Response> {
  // Reading them makes the response belong to one request, so it is never prerendered.
  await params;
  return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
}

export {
  notFound as DELETE,
  notFound as GET,
  notFound as HEAD,
  notFound as OPTIONS,
  notFound as PATCH,
  notFound as POST,
  notFound as PUT,
};
