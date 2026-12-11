import { clerkMiddleware } from '@clerk/tanstack-react-start/server';
import { createMiddleware } from '@tanstack/react-start';

import { isLegalPage } from '@/shared/lib/legal-pages';

const authenticate = clerkMiddleware(({ url }) => ({
  authorizedParties: [process.env.APP_URL ?? url.origin],
})).options.server;
/** Read-only legal pages also skip the server-side Clerk handshake. */
export const authMiddleware = createMiddleware().server((options) => {
  const { handlerType, request, next } = options;
  if (handlerType === 'router' && isLegalPage(new URL(request.url).pathname)) {
    return next();
  }
  if (!authenticate) {
    throw new Error('Clerk request middleware is missing its server handler.');
  }
  return authenticate(options);
});
