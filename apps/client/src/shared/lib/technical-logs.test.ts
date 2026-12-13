import { once } from 'node:events';
import { createServer } from 'node:http';

import { afterEach, expect, test, vi } from 'vite-plus/test';

import { logServerError } from './technical-logs';

afterEach(() => vi.unstubAllEnvs());

test('BFF exports the same technical failure to both local OTLP receivers', async () => {
  const requests = new Map<string, { auth: string | undefined; body: Buffer }>();
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      requests.set(request.url!, {
        auth: request.headers.authorization ?? request.headers['x-sentry-auth']?.toString(),
        body: Buffer.concat(chunks),
      });
      response.end();
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Missing local port');
    }
    const host = '127.0.0.1:' + address.port;
    vi.stubEnv('VITE_SENTRY_DSN', 'http://public:private@' + host + '/42');
    vi.stubEnv('VITE_POSTHOG_URL', 'http://' + host);
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
    logServerError(502, '/api/spaces/{spaceId}');
    const shutdown = Reflect.get(globalThis, Symbol.for('kijk.webLogs.shutdown')) as () => Promise<void>;
    await shutdown();
    expect(requests.size).toBe(2);
    expect(requests.get('/i/v1/logs')?.auth).toBe('Bearer phc_test');
    expect(requests.get('/api/42/integration/otlp/v1/logs')?.auth).toBe('sentry sentry_key=public');
    for (const { body } of requests.values()) {
      expect(body.toString()).toContain('kijk-client');
      expect(body.toString()).toContain('server');
      expect(body.toString()).toContain('BFF request failed');
      expect(body.toString()).toContain('/api/spaces/{spaceId}');
      expect(body.toString()).not.toContain('private');
    }
  } finally {
    Reflect.deleteProperty(globalThis, Symbol.for('kijk.webLogs.shutdown'));
    server.close();
  }
});
