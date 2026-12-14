import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';

import { expect, test } from 'vite-plus/test';

interface Export {
  path: string;
  body: Buffer;
}

function count(payload: Buffer, value: Buffer) {
  let found = 0;
  for (let offset = payload.indexOf(value); offset !== -1; offset = payload.indexOf(value, offset + value.length)) {
    found++;
  }
  return found;
}

test.each(['SIGTERM', 'SIGINT'] as const)(
  'the Node preload sends one scrubbed trace and its logs to every destination after %s drains',
  async (signal) => {
    const exports: Export[] = [];
    const collector = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      request.on('end', () => {
        exports.push({ path: request.url!, body: Buffer.concat(chunks) });
        response.end();
      });
    });
    collector.listen(0, '127.0.0.1');
    await once(collector, 'listening');
    const address = collector.address();
    if (!address || typeof address === 'string') {
      throw new Error('Missing collector port');
    }
    const host = `127.0.0.1:${address.port}`;

    const child = spawn(
      process.execPath,
      [
        '--import',
        './instrumentation.mjs',
        '--input-type=module',
        '-e',
        `import { createServer } from 'node:http';
       import { logs, trace } from '@opentelemetry/api';
       import telemetryPlugin from './src/server/telemetry-shutdown.ts';
       let closeTelemetry;
       telemetryPlugin({ hooks: { hook(name, callback) { if (name === 'close') closeTelemetry = callback; } } });
       let release;
       process.on('message', () => release());
       const server = createServer(async (request, response) => {
         if (request.url.startsWith('/outbound')) {
           const { traceparent, tracestate } = request.headers;
           await new Promise(resolve => { release = resolve; process.send({ traceparent, tracestate }); });
           return response.end('ok');
         }
         trace.getActiveSpan()?.updateName('GET /app').setAttribute('http.route', '/app');
         logs.getLogger('kijk-client').emit({ body: 'BFF request failed', attributes: { 'http.route': '/app' } });
         await fetch('http://127.0.0.1:' + server.address().port + '/outbound?token=private-token');
         response.end('ok');
       });
       server.listen(0, '127.0.0.1', () => console.log(server.address().port));
       for (const signal of ['SIGTERM', 'SIGINT']) {
         process.once(signal, () => {
           server.close(async () => { await closeTelemetry(); process.disconnect(); });
           process.send('draining');
         });
       }`,
      ],
      {
        cwd: new URL('../..', import.meta.url),
        env: {
          ...process.env,
          OTEL_SERVICE_NAME: 'railway-client-test',
          OTEL_SERVICE_VERSION: 'railway-version-test',
          RAILWAY_DEPLOYMENT_ID: 'railway-deployment-test',
          OTEL_TRACES_SAMPLER_ARG: '1',
          OTEL_EXPORTER_OTLP_ENDPOINT: `http://${host}`,
          OTEL_EXPORTER_OTLP_PROTOCOL: 'http/protobuf',
          OTEL_METRICS_EXPORTER: 'none',
          OTEL_LOGS_EXPORTER: 'none',
          VITE_SENTRY_DSN: `http://public:private-secret@${host}/42`,
          VITE_POSTHOG_KEY: 'phc_test',
          VITE_POSTHOG_URL: `http://${host}/`,
        },
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      },
    );
    const exited = once(child, 'exit');
    let errors = '';
    child.stderr?.on('data', (chunk) => (errors += String(chunk)));
    try {
      const port = await new Promise<number>((resolve, reject) => {
        child.once('error', reject);
        child.stdout?.once('data', (chunk) => resolve(Number(String(chunk).trim())));
        child.once('exit', () => reject(new Error(errors)));
      });
      const outbound = once(child, 'message');
      const incomingTraceId = '12345678901234567890123456789012';
      const pendingResponse = fetch(`http://127.0.0.1:${port}/private-account?token=private-token`, {
        headers: { traceparent: `00-${incomingTraceId}-1234567890123456-01`, tracestate: 'vendor=private-state' },
      });
      const [{ traceparent, tracestate }] = (await outbound) as [{ traceparent?: string; tracestate?: string }];
      const draining = once(child, 'message');
      child.kill(signal);
      expect(await draining).toEqual(['draining', undefined]);
      child.send('release');
      expect(await (await pendingResponse).text()).toBe('ok');
      const [code] = await exited;
      expect({ code, errors: errors.replace(/.*ExperimentalWarning.*\n|.*trace-warnings.*\n/g, '') }).toEqual({
        code: 0,
        errors: '',
      });

      // The public edge starts its own trace and forwards only traceparent, never client trace state.
      const traceId = traceparent?.split('-')[1];
      expect(traceId).toMatch(/^[0-9a-f]{32}$/);
      expect(traceId).not.toBe(incomingTraceId);
      expect(tracestate).toBeUndefined();

      const paths = exports.map((item) => item.path).toSorted();
      expect(paths).toEqual(
        [
          '/api/42/integration/otlp/v1/logs',
          '/api/42/integration/otlp/v1/traces',
          '/i/v1/logs',
          '/i/v1/traces',
          '/v1/traces',
        ].toSorted(),
      );
      // The request span, its outgoing call and the log share one trace id. The test's downstream server runs in the
      // same process and, as a public edge, starts a trace of its own.
      const summaries = exports.map(({ path, body }) => {
        const text = body.toString();
        const isTrace = path.endsWith('/traces');
        return {
          path,
          resource: ['kijk-client', 'development', 'deployment.id', 'railway-deployment-test'].every((value) =>
            text.includes(value),
          ),
          leaked: [
            'railway-client-test',
            'railway-version-test',
            'private-token',
            'private-account',
            'private-secret',
          ].filter((value) => text.includes(value)),
          incomingTrace: count(body, Buffer.from(incomingTraceId, 'hex')),
          requestTrace: count(body, Buffer.from(traceId!, 'hex')),
          content: isTrace
            ? ['GET /app', '@opentelemetry/instrumentation-http', '@opentelemetry/instrumentation-undici'].every(
                (value) => text.includes(value),
              )
            : text.includes('BFF request failed'),
        };
      });
      expect(summaries).toEqual(
        exports.map(({ path }) => ({
          path,
          resource: true,
          leaked: [],
          incomingTrace: 0,
          requestTrace: path.endsWith('/logs') ? 1 : 2,
          content: true,
        })),
      );
    } finally {
      if (child.exitCode === null) {
        child.kill('SIGKILL');
      }
      collector.closeAllConnections();
      collector.close();
    }
  },
  15_000,
);
