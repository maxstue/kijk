import { http, HttpResponse } from 'msw';
import { expect, test, vi } from 'vite-plus/test';

import { worker } from '@/test/mocks/browser';

import { logBffUnreachable, shutdownLogs } from './technical-logs';

test('browser logs reach both destinations without including the page URL', async () => {
  const logs = new Map<string, string>();
  worker.use(
    http.post(location.origin + '/*/v1/logs', async ({ request }) => {
      logs.set(new URL(request.url).pathname, new TextDecoder().decode(await request.arrayBuffer()));
      return new HttpResponse(null, { status: 200 });
    }),
  );
  vi.stubEnv('VITE_SENTRY_DSN', location.protocol + '//public@' + location.host + '/42');
  vi.stubEnv('VITE_POSTHOG_URL', location.origin);
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
  try {
    logBffUnreachable('POST');
    await shutdownLogs();
    expect([...logs.keys()].toSorted()).toEqual(['/api/42/integration/otlp/v1/logs', '/i/v1/logs']);
    for (const body of logs.values()) {
      expect(body).toContain('kijk-client');
      expect(body).toContain('browser');
      expect(body).toContain('BFF request unreachable');
      expect(body).toContain('POST');
      expect(body).not.toContain(location.host);
    }
  } finally {
    vi.unstubAllEnvs();
  }
});
