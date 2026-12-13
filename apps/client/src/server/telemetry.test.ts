import { trace } from '@opentelemetry/api';
import type { Span } from '@opentelemetry/api';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { captureServerError, nameRequestSpan, serverRouteTemplate, toServerErrorEvent } from './telemetry';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function activeSpan(recording: boolean) {
  const span = {
    isRecording: () => recording,
    spanContext: () => ({ traceId: '0af7651916cd43dd8448eb211c80319c', spanId: 'b7ad6b7169203331', traceFlags: 1 }),
    setAttribute: vi.fn<Span['setAttribute']>(),
    updateName: vi.fn<Span['updateName']>(),
  };
  span.setAttribute.mockReturnValue(span as unknown as Span);
  span.updateName.mockReturnValue(span as unknown as Span);
  vi.spyOn(trace, 'getActiveSpan').mockReturnValue(span as unknown as Span);
  return span;
}

test('names the request span after its route template only', () => {
  const span = activeSpan(true);
  nameRequestSpan(new Request('https://app.example/x', { method: 'PROPFIND' }), '/api/spaces/{spaceId}');
  expect(span.updateName).toHaveBeenCalledWith('OTHER /api/spaces/{spaceId}');
  expect(span.setAttribute).toHaveBeenCalledWith('http.route', '/api/spaces/{spaceId}');
});

test.each([
  [true, '0af7651916cd43dd8448eb211c80319c'],
  [false, undefined],
])('links a server error to the exported trace only (recording: %s)', async (recording, traceId) => {
  activeSpan(recording);
  vi.stubEnv('VITE_SENTRY_DSN', '');
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
  vi.stubEnv('VITE_POSTHOG_URL', 'https://eu.i.posthog.example/');
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response());
  vi.stubGlobal('fetch', fetch);

  captureServerError(new Error('private'));
  captureServerError(new Error('private'));

  const bodies = fetch.mock.calls.map(([, init]) => JSON.parse(init?.body as string));
  expect(bodies[0].properties.trace_id).toBe(traceId);
  expect(bodies[0].distinct_id).not.toBe(bodies[1].distinct_id);
  expect(JSON.stringify(bodies)).not.toContain('private');
});

test('server traces retain only route templates, never IDs, search or fragments', () => {
  expect(
    serverRouteTemplate(
      new Request('https://app.example/api/spaces/private-space/imports/private-import?token=secret#details'),
    ),
  ).toBe('/api/spaces/{spaceId}/imports/{id}');
  expect(serverRouteTemplate(new Request('https://app.example/private-space/finances?counterparty=private'))).toBe(
    '/app',
  );
  expect(serverRouteTemplate(new Request('https://app.example/api/unknown/private'))).toBe('/api');
});

test('server errors discard messages and sensitive URL data before either provider receives them', () => {
  const error = new Error('private@example.test secret-token');
  error.stack =
    'Error: private@example.test secret-token\n    at example (https://app.example/main.js?token=secret-token:10:20)';
  const event = toServerErrorEvent(error);
  expect(event.exception?.values?.[0]?.value).toBe('[Filtered]');
  expect(JSON.stringify(event)).not.toContain('private@example.test');
  expect(JSON.stringify(event)).not.toContain('secret-token');
  expect(event.exception?.values?.[0]?.type).toBe('Error');
});
