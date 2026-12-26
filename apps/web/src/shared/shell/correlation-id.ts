/**
 * What a visitor can give to support to find one failure in the logs: the `correlationId` that the API
 * sent with its problem details. Nothing else of an error is for visitors, neither its message nor the
 * `digest` of Next.js.
 */
export function correlationIdOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('correlationId' in error)) {
    return undefined;
  }
  const { correlationId } = error;
  return typeof correlationId === 'string' && correlationId !== '' ? correlationId : undefined;
}
