import './zod-setup.ts';
import { z } from 'zod';
import type { Permission } from './permission.ts';

/** The one versioned prefix of the API. Other paths below `/api/` belong to the app itself. */
export const apiPrefix = '/api/v1';

/** What a URL can carry. A schema for `params` or `query` reads text and may give another type. */
type TextFields = Readonly<Record<string, string | undefined>>;
export type TextSchema = z.ZodType<object, TextFields>;

/**
 * One operation of the API. The client builds its request from it. The server takes its route from it,
 * the permission it needs, and the checks of the request and of its own answer. So neither can leave
 * the contract without an error.
 */
export interface Endpoint<
  Params extends TextSchema = TextSchema,
  Query extends TextSchema = TextSchema,
  Body extends z.ZodType = z.ZodType,
  Answer extends z.ZodType = z.ZodType,
> {
  readonly method: 'DELETE' | 'GET' | 'POST' | 'PUT';
  /** Below the prefix. `{name}` is the parameter of that name. */
  readonly path: `/${string}`;
  readonly permission: Permission;
  readonly params: Params;
  readonly query: Query;
  readonly body: Body;
  /** Of an answer without a problem. With 204 there is no body. */
  readonly status: 200 | 201 | 204;
  readonly answer: Answer;
}

/** For an endpoint without parameters in its path or its query. */
export const nothingInUrl = z.object({});

/** For a request or an answer without a body. */
export const noBody = z.undefined();

/** Checks a table of endpoints and keeps the types of its schemas. */
export function defineEndpoints<const Endpoints extends Readonly<Record<string, Endpoint>>>(
  endpoints: Endpoints,
): Endpoints {
  return endpoints;
}
