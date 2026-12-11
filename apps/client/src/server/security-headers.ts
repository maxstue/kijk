import { createMiddleware } from '@tanstack/react-start';
import { setResponseHeaders } from '@tanstack/react-start/server';

/** Uses the canonical public protocol because Railway terminates TLS before the Start server. */
export const securityHeaders = createMiddleware().server(async ({ next, handlerType }) => {
  const headers = new Headers({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  });
  const https = process.env.APP_URL?.startsWith('https://');
  if (https) {
    headers.set('Strict-Transport-Security', 'max-age=31536000');
  }

  // Vite's development client uses its own injected scripts. Apply the document policy to the built app.
  const cspNonce = import.meta.env.PROD && handlerType === 'router' ? crypto.randomUUID() : undefined;
  if (cspNonce) {
    headers.set(
      'Content-Security-Policy',
      `script-src 'nonce-${cspNonce}' 'strict-dynamic'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`,
    );
  }
  setResponseHeaders(headers);
  const result = await next({ context: { cspNonce } });
  if (cspNonce && result.response.headers.get('content-type')?.startsWith('text/html')) {
    result.response.headers.set('Cache-Control', 'no-store');
  }
  return result;
});
