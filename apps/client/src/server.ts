import { createStartHandler, defaultStreamHandler, handleStartError } from '@tanstack/react-start/server';
import { createServerEntry } from '@tanstack/react-start/server-entry';

import { apiProblem } from './server/problem';
import { captureServerError, logServerError, nameRequestSpan, serverRouteTemplate } from './server/telemetry';

const handleRequest = createStartHandler(defaultStreamHandler);

/** Server-only lifecycle; request state stays inside Start's request context. */
export default createServerEntry({
  async fetch(request, options) {
    const route = serverRouteTemplate(request);
    nameRequestSpan(request, route);
    try {
      const response = await handleRequest(request, options);
      if (response.status >= 500) {
        logServerError(response.status, route);
      }
      // Clerk may serialize signed-in state even into an otherwise public page.
      response.headers.set('Cache-Control', 'no-store');
      return response;
    } catch (error) {
      logServerError(500, route);
      captureServerError(error);
      if (new URL(request.url).pathname.startsWith('/api/')) {
        return apiProblem(request, 500, 'We could not complete your request. Please try again shortly.');
      }
      return handleStartError(error);
    }
  },
});
