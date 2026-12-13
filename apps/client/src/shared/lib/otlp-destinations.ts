// Self-contained: the Node preload (`instrumentation.mjs`) imports this file directly, without path aliases.

export interface OtlpDestination {
  headers: Record<string, string>;
  url: string;
}

/** Derives the OTLP endpoint and its public key header from a Sentry DSN. */
export function sentryDestination(dsn: string, signal: 'traces' | 'logs' = 'traces'): OtlpDestination | undefined {
  try {
    const { host, password: _secret, pathname, protocol, username } = new URL(dsn);
    const projectId = pathname.split('/').findLast(Boolean);
    if (!username || !projectId) {
      return undefined;
    }
    return {
      headers: { 'x-sentry-auth': `sentry sentry_key=${username}` },
      url: `${protocol}//${host}/api/${projectId}/integration/otlp/v1/${signal}`,
    };
  } catch {
    return undefined;
  }
}

/** Derives the OTLP endpoint from the PostHog ingestion host and authenticates with the public project token. */
export function posthogDestination(key: string, url: string, signal: 'traces' | 'logs' = 'traces'): OtlpDestination {
  let host = url;
  while (host.endsWith('/')) {
    host = host.slice(0, -1);
  }
  return { headers: { Authorization: `Bearer ${key}` }, url: `${host}/i/v1/${signal}` };
}
