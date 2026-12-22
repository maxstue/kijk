import { afterEach, expect, test, vi } from 'vite-plus/test';

import * as accountsApi from './accounts/requests';
import { configureApiClient, createApiClient } from './client';
import { ApiError } from './errors';
import { ResponseError, type ResponseErrorConfig } from './generated/.kubb/client';
import { accountsDelete, consumptionsExportMonth, usersMe } from './generated/sdk';
import type * as Api from './generated/types';
import * as importsApi from './imports/requests';
import * as usersApi from './users/requests';

afterEach(() => vi.unstubAllGlobals());

test('isolated API clients never share authentication callbacks', async () => {
  const tokens: Array<string | null> = [];
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (input) => {
    tokens.push((input as Request).headers.get('Authorization'));
    return Response.json({ status: 'Ready' });
  });
  const alice = createApiClient({ baseUrl: 'https://api.example.test', fetch, getAuthToken: () => 'alice' });
  const bob = createApiClient({ baseUrl: 'https://api.example.test', fetch, getAuthToken: () => 'bob' });
  await Promise.all([usersMe({ client: alice }), usersMe({ client: bob })]);
  expect(tokens.toSorted((left, right) => (left ?? '').localeCompare(right ?? ''))).toEqual([
    'Bearer alice',
    'Bearer bob',
  ]);
});

test('the same-origin BFF transport does not add a bearer header', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ status: 'Ready' }));
  const browser = createApiClient({ baseUrl: 'https://app.example.test', fetch });
  await usersMe({ client: browser });
  expect((fetch.mock.calls[0][0] as Request).headers.has('Authorization')).toBe(false);
});

test('default headers accompany reads, mutations and downloads', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => Response.json({}));
  const browser = createApiClient({ baseUrl: 'https://app.example.test', fetch, headers: { 'X-CSRF': '1' } });
  await usersMe({ client: browser });
  await consumptionsExportMonth({
    client: browser,
    path: { spaceId: 'space' },
    query: { year: 2026, month: 'january' },
    throwOnError: false,
  });
  await accountsDelete({ client: browser, path: { spaceId: 'space', id: 'account' } });
  expect(fetch.mock.calls.map(([request]) => (request as Request).headers.get('X-CSRF'))).toEqual(['1', '1', '1']);
});

function respond(response: Response) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
  configureApiClient({ baseUrl: 'https://api.example.test', getAuthToken: () => null });
}

test('deleting an account accepts a successful response without a body', async () => {
  respond(new Response(null, { status: 204 }));
  await expect(accountsApi.remove('space', 'account')).resolves.toBeUndefined();
});

test('the same middleware raises problem details for reads and bodyless mutations', async () => {
  const problem = { status: 403, title: 'Forbidden', detail: 'No permission for this account' };
  for (const request of [() => accountsApi.list('space'), () => accountsApi.remove('space', 'account')]) {
    respond(Response.json(problem, { status: 403 }));
    await expect(request()).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      message: problem.detail,
      data: problem,
    });
  }
});

test.each([
  { body: 'Gateway unavailable', expected: 'Gateway unavailable' },
  { body: null, expected: 'Bad Gateway' },
])('handles non-JSON and empty HTTP failures: $body', async ({ body, expected }) => {
  respond(new Response(body, { status: 502, statusText: 'Bad Gateway' }));
  await expect(accountsApi.remove('space', 'account')).rejects.toBeInstanceOf(ApiError);
  respond(new Response(body, { status: 502, statusText: 'Bad Gateway' }));
  await expect(accountsApi.list('space')).rejects.toMatchObject({ status: 502, message: expected });
});

test('lists every validation message of a validation problem', async () => {
  const problem = {
    status: 400,
    title: 'One or more validation errors occurred.',
    errors: { Name: ["E0004: 'Name' must be set", "E0004: 'Name' is too short"], Color: ['E0004: Invalid color'] },
  };
  respond(Response.json(problem, { status: 400 }));
  const error = await accountsApi.list('space').catch((thrown: unknown) => thrown);

  expect(ApiError.isApiError(error) && error.getErrorsString()).toBe(
    "E0004: 'Name' must be set, E0004: 'Name' is too short, E0004: Invalid color",
  );
});

test('does not send or store a trace id', async () => {
  respond(new Response(null, { status: 204, headers: { 'X-Trace-Id': 'server-id' } }));
  await accountsApi.remove('space', 'account');
  respond(new Response(null, { status: 204 }));
  await accountsApi.remove('space', 'account');

  const [request] = vi.mocked(fetch).mock.calls[0] as [Request];
  expect(request.headers.has('X-Trace-Id')).toBe(false);
  expect(new URL(request.url).pathname).toBe('/api/spaces/space/accounts/account');
});

test('an import upload sends the bank export as multipart form data', async () => {
  respond(Response.json({ id: 'import' }));
  const file = new File(['date;amount'], 'export.csv', { type: 'text/csv' });
  await importsApi.start('space', { accountId: 'account', file });

  const [request] = vi.mocked(fetch).mock.calls[0] as [Request];
  expect(request.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/);
  const form = await request.formData();
  expect(form.get('accountId')).toBe('account');
  expect(await (form.get('file') as File).text()).toBe('date;amount');
});

test('a data export is downloaded as a file named by the API', async () => {
  respond(
    new Response('PK', {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename=kijk-export-20261001-080000.zip',
      },
    }),
  );

  const download = await usersApi.downloadExport('export');

  expect(await download.blob.text()).toBe('PK');
  expect(download.fileName).toBe('kijk-export-20261001-080000.zip');
});

test('the thrown ApiError is the error type that generated Kubb helpers declare', async () => {
  respond(Response.json({ status: 400, title: 'Bad Request', errors: { Name: ['Required'] } }, { status: 400 }));
  const error = await accountsApi.create('space', { name: '' } as Api.CreateAccountRequest).catch((thrown) => thrown);

  // Compile-time check: generated mutation and query options type their error with the operation's error statuses
  // (400 validation problem, 401/403/429/500 problem, 404 problem details).
  const declared: ResponseErrorConfig<
    Api.AccountsCreateStatus400 | Api.AccountsCreateStatus401 | Api.AccountsCreateStatus404
  > = error as ApiError;
  expect(declared).toBeInstanceOf(ResponseError);
  expect(declared).toBeInstanceOf(ApiError);
  expect(declared).toMatchObject({ status: 400, data: { title: 'Bad Request' }, message: 'Bad Request' });
  expect(declared.request.method).toBe('POST');
});
