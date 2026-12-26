import { type Endpoint, noBody } from '@gaffyard/contracts/endpoint';
import type { ApiProblemCode } from '@gaffyard/contracts/error-code';
import { fieldErrorsOf } from '@gaffyard/contracts/field-error';
import type { Permission } from '@gaffyard/contracts/permission';
import type { Problem } from '@gaffyard/contracts/problem';
import type { z } from 'zod';

/** Thrown by a handler to answer with a problem of the contract. */
export class ApiProblem extends Error {
  override readonly name = 'ApiProblem';
  readonly code: ApiProblemCode;
  readonly fieldErrors: Problem['fieldErrors'];

  constructor(code: ApiProblemCode, fieldErrors?: Problem['fieldErrors']) {
    super(code);
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

type Endpoints = Readonly<Record<string, Endpoint>>;

/** Only computes: the checks of its endpoint are done before it, and that of its answer after it. */
type Handler<Of extends Endpoint> = (input: {
  readonly params: z.output<Of['params']>;
  readonly query: z.output<Of['query']>;
  readonly body: z.output<Of['body']>;
}) => Promise<z.input<Of['answer']>>;

const fromContract = Symbol('from a contract');

/** Comes from `implement` only: the symbol is not exported, so no route exists outside the contract. */
export interface Route {
  readonly [fromContract]: true;
  /** The name of the endpoint in the contract. */
  readonly name: string;
  readonly method: Endpoint['method'];
  readonly permission: Permission;
  /** The parameters in the path, or null when it is the path of another endpoint. */
  readonly match: (path: string) => Readonly<Record<string, string>> | null;
  readonly answer: (
    request: Request,
    params: Readonly<Record<string, string>>,
  ) => Promise<Response>;
}

/**
 * The routes of one table of the contract. An endpoint without a handler does not compile, and neither
 * does a handler without an endpoint.
 */
export function implement<Table extends Endpoints>(
  endpoints: Table,
  handlers: { readonly [Name in keyof Table]: Handler<Table[Name]> },
): readonly Route[] {
  const isName = (name: string): name is keyof Table & string => Object.hasOwn(endpoints, name);
  return Object.keys(endpoints)
    .filter(isName)
    .map((name) => createRoute(name, endpoints[name], handlers[name]));
}

/**
 * Puts a handler behind the checks of its endpoint. Its answer is checked too: one that leaves the
 * contract is a failure of the server and never reaches the client.
 */
function createRoute<Of extends Endpoint>(name: string, endpoint: Of, handler: Handler<Of>): Route {
  const { method, path, permission, status } = endpoint;
  const names = [...path.matchAll(/\{(\w+)\}/g)].map(([, parameter = '']) => parameter);
  const pattern = new RegExp(`^${path.replace(/\{\w+\}/g, '([^/]+)')}$`);
  return {
    [fromContract]: true,
    name,
    method,
    permission,
    match: (candidate) => {
      const found = pattern.exec(candidate);
      return (
        found &&
        Object.fromEntries(names.map((parameter, index) => [parameter, found[index + 1] ?? '']))
      );
    },
    answer: async (request, rawParams) => {
      const params = check<Of['params']>(endpoint.params, rawParams, 'invalid_request');
      const search = new URL(request.url).searchParams;
      const query = check<Of['query']>(endpoint.query, singleValues(search), 'invalid_request');
      const json = Object.is(endpoint.body, noBody) ? undefined : await readJson(request);
      const body = check<Of['body']>(endpoint.body, json, 'validation_failed');
      const answer = endpoint.answer.parse(await handler({ params, query, body }));
      return status === 204
        ? new Response(null, { status, headers })
        : Response.json(answer, { status, headers });
    },
  };
}

const headers = { 'Cache-Control': 'no-store' };

function check<Schema extends z.ZodType>(
  schema: Schema,
  value: unknown,
  code: ApiProblemCode,
): z.output<Schema> {
  const result = schema.safeParse(value, { reportInput: true });
  if (!result.success) {
    throw new ApiProblem(code, fieldErrorsOf(result.error));
  }
  return result.data;
}

/** A parameter that is there twice has no single meaning, so it is rejected. */
function singleValues(search: URLSearchParams): Record<string, string> {
  const values = Object.fromEntries(search);
  if (Object.keys(values).length !== search.size) {
    throw new ApiProblem('invalid_request');
  }
  return values;
}

/** Far more than a record needs. All of a body is in memory while it is read. */
const maxBodyBytes = 100_000;

/**
 * Another media type is refused: a page of another site can send plain text without asking first, but
 * not JSON.
 */
async function readJson(request: Request): Promise<unknown> {
  const [mediaType] = (request.headers.get('Content-Type') ?? '').split(';');
  if (mediaType?.trim().toLowerCase() !== 'application/json') {
    throw new ApiProblem('unsupported_media_type');
  }
  const text = await readText(request);
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiProblem('invalid_request');
  }
}

/** The bytes are counted while they come, because a client need not say how many there are. */
async function readText({ body }: Request): Promise<string> {
  const reader = body?.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  for (let next = await reader?.read(); next && !next.done; next = await reader?.read()) {
    bytes += next.value.byteLength;
    if (bytes > maxBodyBytes) {
      await reader?.cancel();
      throw new ApiProblem('payload_too_large');
    }
    text += decoder.decode(next.value, { stream: true });
  }
  return text + decoder.decode();
}
