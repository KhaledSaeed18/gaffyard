import { problemResponse } from '@gaffyard/mock-api/problem-response';

/**
 * Every path below `/api`, and `/api` itself, without a route of its own. Without this file it would reach the page
 * `[tenant]/[locale]`, whose 404 Next.js stores for each path (DEC-34). For the same reason there is
 * no `generateStaticParams` here.
 *
 * In a build that selects this host, the mock API answers. In any other it is in the browser, and a
 * request that gets here is an error of the client.
 */
async function answer(
  request: Request,
  { params }: RouteContext<'/api/[[...path]]'>,
): Promise<Response> {
  // Reading them makes the response belong to one request, so it is never prerendered.
  await params;
  // The bundler leaves out the import when the condition is false and written here.
  if (process.env.NEXT_PUBLIC_MOCK_API_HOST === 'route-handler') {
    const { answerOnServer } = await import('@/shared/api/mock/mock-route.server');
    return answerOnServer(request);
  }
  return problemResponse('route_not_found');
}

export {
  answer as DELETE,
  answer as GET,
  answer as HEAD,
  answer as OPTIONS,
  answer as PATCH,
  answer as POST,
  answer as PUT,
};
