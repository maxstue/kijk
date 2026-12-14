import { readFileSync } from 'node:fs';

import { isSpanContextValid, trace, TraceFlags } from '@opentelemetry/api';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-proto';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { BatchSpanProcessor, ParentBasedSampler, TraceIdRatioBasedSampler } from '@opentelemetry/sdk-trace';
import { register } from 'import-in-the-middle/register-hooks.mjs';

import { posthogDestination, sentryDestination } from './src/shared/lib/otlp-destinations.ts';

// Preloaded by Node before Nitro: the one OpenTelemetry SDK of the BFF. Every configured destination (Sentry, PostHog
// and Railway) receives the same scrubbed spans and logs, so the BFF span, its relay call and the API span form one trace.

const allowedAttributes = new Set([
  'http.request.method',
  'http.response.status_code',
  'http.route',
  'network.protocol.version',
  'server.address',
  'server.port',
  'error.type',
]);

/** Returns a view of the span with allowlisted attributes only; URLs, headers, events and status messages stay local. */
export function scrubSpan(span) {
  return Object.assign(Object.create(span), {
    attributes: Object.fromEntries(Object.entries(span.attributes).filter(([key]) => allowedAttributes.has(key))),
    events: [],
    links: [],
    status: { code: span.status.code },
  });
}

function scrubbing(exporter) {
  return {
    export: (spans, done) => exporter.export(spans.map(scrubSpan), done),
    forceFlush: () => exporter.forceFlush?.() ?? Promise.resolve(),
    shutdown: () => exporter.shutdown(),
  };
}

/**
 * The BFF is the public edge: it starts every trace itself and ignores incoming `traceparent`/`tracestate`, so clients
 * can neither force sampling nor choose trace IDs. Toward the API it sends only `traceparent`, never vendor trace
 * state.
 */
export const edgePropagator = {
  inject(context, carrier, setter) {
    const span = trace.getSpanContext(context);
    if (span && isSpanContextValid(span)) {
      const sampled = span.traceFlags & TraceFlags.SAMPLED ? '01' : '00';
      setter.set(carrier, 'traceparent', `00-${span.traceId}-${span.spanId}-${sampled}`);
    }
  },
  extract: (context) => context,
  fields: () => ['traceparent'],
};

function isTelemetryUrl(value) {
  try {
    const url = new URL(value);
    const configured = [
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
      process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT,
      process.env.VITE_POSTHOG_URL,
      process.env.VITE_SENTRY_DSN,
    ];
    return (
      url.hostname.endsWith('.sentry.io') || configured.some((target) => target && new URL(target).host === url.host)
    );
  } catch {
    return false;
  }
}

function destinations(signal) {
  const result = [];
  const sentry = process.env.VITE_SENTRY_DSN && sentryDestination(process.env.VITE_SENTRY_DSN, signal);
  if (sentry) {
    result.push(sentry);
  }
  if (process.env.VITE_POSTHOG_KEY && process.env.VITE_POSTHOG_URL) {
    result.push(posthogDestination(process.env.VITE_POSTHOG_KEY, process.env.VITE_POSTHOG_URL, signal));
  }
  return result;
}

const railway = Boolean(process.env.OTEL_EXPORTER_OTLP_ENDPOINT || process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT);
const traceExporters = destinations('traces').map((destination) => new OTLPTraceExporter(destination));
if (railway) {
  // No options: endpoint, protocol and authentication come from Railway's OTEL_* variables.
  traceExporters.push(new OTLPTraceExporter());
}

if (traceExporters.length) {
  // In-thread loader hook (`module.registerHooks`) so the instrumentations can patch the HTTP modules Nitro imports as
  // ECMAScript modules; it replaces the deprecated `--experimental-loader` and `module.register()`.
  register({ include: ['http', 'https'] });
  const release = JSON.parse(readFileSync(new URL('./src/release-metadata.json', import.meta.url), 'utf8'));
  const sampleRate = Number(process.env.OTEL_TRACES_SAMPLER_ARG ?? 0.1);
  const sdk = new NodeSDK({
    autoDetectResources: false,
    resource: resourceFromAttributes({
      'service.name': 'kijk-client',
      'service.version': release.version,
      'deployment.environment.name': process.env.NODE_ENV ?? 'production',
      'kijk.runtime': 'server',
      // Railway's OTEL_SERVICE_VERSION holds its deployment id for CLI deployments; the version stays the release.
      ...(process.env.RAILWAY_DEPLOYMENT_ID && { 'deployment.id': process.env.RAILWAY_DEPLOYMENT_ID }),
    }),
    sampler: new ParentBasedSampler({ root: new TraceIdRatioBasedSampler(sampleRate) }),
    textMapPropagator: edgePropagator,
    metricReaders: [],
    spanProcessors: traceExporters.map((exporter) => new BatchSpanProcessor({ exporter: scrubbing(exporter) })),
    // Only the BFF's own fixed log events are emitted (see `server/telemetry.ts`); Railway keeps its stdout logs.
    logRecordProcessors: destinations('logs').map(
      (destination) => new BatchLogRecordProcessor({ exporter: new OTLPLogExporter(destination) }),
    ),
    instrumentations: [
      new HttpInstrumentation({
        ignoreOutgoingRequestHook: (request) => isTelemetryUrl(`${request.protocol}//${request.getHeader('host')}`),
      }),
      new UndiciInstrumentation({ ignoreRequestHook: (request) => isTelemetryUrl(request.origin) }),
    ],
  });
  sdk.start();
  // Nitro's bundled plugin (`server/telemetry-shutdown.ts`) calls this after HTTP requests drain.
  let shutdown;
  globalThis[Symbol.for('kijk.telemetry.shutdown')] = () => (shutdown ??= sdk.shutdown());
}
