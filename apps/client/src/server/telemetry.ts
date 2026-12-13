import { logs, SeverityNumber, trace } from '@opentelemetry/api';
import * as Sentry from '@sentry/node';

import release from '@/release-metadata.json';
import { scrubErrorEvent } from '@/shared/lib/error-event-scrubber';
import { trimTrailingSlashes } from '@/shared/utils/url';

import { matchApiOperation } from './api-relay';

// Spans and logs come from the OpenTelemetry SDK that `instrumentation.mjs` preloads; this module only names the
// active request span and emits fixed log events through the global API.

let errorsInitialized = false;

/** Keeps route identifiers and arbitrary request input out of server traces. */
export function serverRouteTemplate(request: Request) {
  const path = new URL(request.url).pathname;
  if (['/', '/privacy', '/terms', '/imprint', '/auth', '/sso-callback', '/health'].includes(path)) {
    return path;
  }
  return matchApiOperation(path, request.method) ?? (path.startsWith('/api/') ? '/api' : '/app');
}

/** Names the HTTP server span of the request after its route template, the only route data it carries. */
export function nameRequestSpan(request: Request, route: string) {
  const method = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(request.method)
    ? request.method
    : 'OTHER';
  trace.getActiveSpan()?.updateName(`${method} ${route}`).setAttribute('http.route', route);
}

/** Logs a failed BFF request with its status and route template only; it joins the active trace. */
export function logServerError(status: number, route: string) {
  logs.getLogger('kijk-client').emit({
    severityNumber: SeverityNumber.ERROR,
    severityText: 'ERROR',
    body: 'BFF request failed',
    attributes: { 'http.response.status_code': status, 'http.route': route },
  });
}

/** The trace of the current request, if it is exported, so both tools can link the error to it. */
function recordedTrace() {
  const span = trace.getActiveSpan();
  return span?.isRecording() ? span.spanContext() : undefined;
}

/** Sends the same allowlisted error type and stack to both tools; messages and request context are discarded. */
export function captureServerError(error: unknown) {
  if (!errorsInitialized) {
    Sentry.init({
      dsn: process.env.VITE_SENTRY_DSN,
      enabled: Boolean(process.env.VITE_SENTRY_DSN),
      defaultIntegrations: false,
      tracesSampleRate: 0,
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpBodies: [],
        databaseQueryData: false,
        genAI: { inputs: false, outputs: false },
      },
      maxBreadcrumbs: 0,
      // Keeps only the trace link that `captureServerError` sets; Sentry would otherwise add an unrelated trace id.
      beforeSend: (event) => {
        const linked = event.contexts?.trace;
        return {
          ...scrubErrorEvent(event),
          ...(linked && { contexts: { trace: { trace_id: linked.trace_id, span_id: linked.span_id } } }),
        };
      },
    });
    errorsInitialized = true;
  }
  const event = toServerErrorEvent(error);
  const linked = recordedTrace();
  // An explicit undefined trace replaces the random trace id Sentry's scope would add.
  Sentry.captureEvent({
    ...event,
    contexts: { trace: linked && { trace_id: linked.traceId, span_id: linked.spanId } },
  });
  const key = process.env.VITE_POSTHOG_KEY;
  const host = process.env.VITE_POSTHOG_URL;
  if (key && host) {
    void fetch(`${trimTrailingSlashes(host)}/i/v0/e/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: key,
        event: '$exception',
        // A fresh id per error, as in the API, keeps errors from being attributed to one shared person.
        distinct_id: crypto.randomUUID(),
        properties: {
          $process_person_profile: false,
          ...(linked && { trace_id: linked.traceId }),
          $lib: 'kijk-client',
          $lib_version: release.version,
          $exception_level: 'error',
          $exception_list: event.exception?.values?.map((exception) => ({
            type: exception.type,
            value: '[Filtered]',
            stacktrace: { type: 'raw', frames: exception.stacktrace?.frames },
          })),
        },
      }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined);
  }
}

/** Produces only error type and sanitized stack frames, including for non-Error thrown values. */
export function toServerErrorEvent(error: unknown) {
  const value = error instanceof Error ? error : new Error('UnknownError');
  return scrubErrorEvent({
    type: undefined,
    level: 'error',
    platform: 'node',
    release: release.version,
    exception: {
      values: [
        { type: value.name, value: '[Filtered]', stacktrace: { frames: Sentry.defaultStackParser(value.stack ?? '') } },
      ],
    },
  });
}
