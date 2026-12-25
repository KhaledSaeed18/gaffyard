import { problemSchema } from '@spike/contracts/problem';
import type { z } from 'zod';
import { mockApiReady } from '../lib/mock-api';
import { ApiError } from './api-error';

const validatesResponses = process.env.NODE_ENV !== 'production';

async function toApiError(response: Response): Promise<ApiError> {
  const problem = problemSchema.safeParse(await response.json().catch(() => undefined));
  return new ApiError(
    problem.success
      ? problem.data
      : {
          type: 'about:blank',
          title: response.statusText,
          status: response.status,
          code: 'unknown',
        },
  );
}

export async function apiClient<Schema extends z.ZodType>(
  schema: Schema,
  path: string,
  init?: RequestInit,
): Promise<z.output<Schema>> {
  await mockApiReady();
  const response = await fetch(`/api/v1${path}`, {
    ...init,
    headers: { accept: 'application/json', 'content-type': 'application/json', ...init?.headers },
  });
  if (!response.ok) throw await toApiError(response);
  const body: unknown = await response.json();
  // Parsing boundary: production trusts the contract, development and tests verify it.
  return validatesResponses ? schema.parse(body) : (body as z.output<Schema>);
}
