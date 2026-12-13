import type { Span } from '@opentelemetry/api';
import { context, SeverityNumber, trace } from '@opentelemetry/api';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-proto';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs';

import release from '@/release-metadata.json';

import { posthogDestination, sentryDestination } from './otlp-destinations';

let provider: LoggerProvider | undefined;

function createProvider() {
  const dsn = import.meta.env.SSR ? process.env.VITE_SENTRY_DSN : import.meta.env.VITE_SENTRY_DSN;
  const key = import.meta.env.SSR ? process.env.VITE_POSTHOG_KEY : import.meta.env.VITE_POSTHOG_KEY;
  const url = import.meta.env.SSR ? process.env.VITE_POSTHOG_URL : import.meta.env.VITE_POSTHOG_URL;
  const destinations = [];
  if (dsn) {
    const sentry = sentryDestination(dsn, 'logs');
    if (sentry) {
      destinations.push(sentry);
    }
  }
  if (key && url) {
    destinations.push(posthogDestination(key, url, 'logs'));
  }
  // Nitro and the Start handler are bundled separately. The close hook must drain this exact provider.
  if (import.meta.env.SSR) {
    Reflect.set(globalThis, Symbol.for('kijk.webLogs.shutdown'), shutdownLogs);
  }
  return new LoggerProvider({
    resource: resourceFromAttributes({
      'service.name': 'kijk-client',
      'kijk.runtime': import.meta.env.SSR ? 'server' : 'browser',
      'service.version': release.version,
      'deployment.environment.name': import.meta.env.MODE,
    }),
    processors: destinations.map(
      (destination) => new BatchLogRecordProcessor({ exporter: new OTLPLogExporter(destination) }),
    ),
  });
}

// Never forward console arguments, request data, or exception text. Without an explicit span, the SDK links the active
// trace context, if any.
function emit(body: string, attributes: Record<string, string | number>, span?: Span) {
  try {
    provider ??= createProvider();
    provider.getLogger('kijk').emit({
      severityNumber: SeverityNumber.ERROR,
      severityText: 'ERROR',
      body,
      attributes,
      context: span?.isRecording() ? trace.setSpan(context.active(), span) : undefined,
    });
  } catch {
    // A telemetry failure must not replace the original failure.
  }
}

/** A browser request that never reached the BFF, so neither the BFF nor the API could log it. */
export function logBffUnreachable(method: string) {
  emit('BFF request unreachable', { 'http.request.method': method });
}

export function logServerError(status: number, route: string, span?: Span) {
  emit('BFF request failed', { 'http.response.status_code': status, 'http.route': route }, span);
}

export function shutdownLogs() {
  return provider?.shutdown();
}
