import { configureApiClient } from '@kijk/api/client';

/** Required on every relayed request; cross-site pages cannot set a custom header without a CORS preflight. */
export const bffRequestHeader = { name: 'X-CSRF', value: '1' } as const;

/** Uses the web app's same-origin BFF; credentials and upstream tokens are handled by the server. */
export function setupApiClient() {
  configureApiClient({
    baseUrl: globalThis.location.origin,
    headers: { [bffRequestHeader.name]: bffRequestHeader.value },
    fetch: reportUnreachable,
  });
}

/** Logs requests that fail before any response, such as offline clients or an unreachable BFF; errors still propagate. */
async function reportUnreachable(input: RequestInfo | URL, init?: RequestInit) {
  try {
    return await globalThis.fetch(input, init);
  } catch (error) {
    const method = input instanceof Request ? input.method : (init?.method ?? 'GET');
    if (!(error instanceof DOMException && error.name === 'AbortError')) {
      void import('./technical-logs').then(({ logBffUnreachable }) => logBffUnreachable(method)).catch(() => undefined);
    }
    throw error;
  }
}
