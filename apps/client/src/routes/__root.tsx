import type { QueryClient } from '@tanstack/react-query';
import {
  ClientOnly,
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useLocation,
  useRouter,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Suspense } from 'react';

import { App } from '@/app';
import { AnalyticsTracker } from '@/app/root/analytics-tracker';
import { WebAuthProvider } from '@/app/root/auth-provider';
import { RootDevtools } from '@/app/root/devtools';
import { Favicon } from '@/app/root/favicon';
import { themeScript } from '@/app/root/theme-script';
import { InitLoader } from '@/shared/components/ui/loaders/init-loader';
import { isLegalPage } from '@/shared/lib/legal-pages';
import type { AuthGateway } from '@/shared/runtime/auth';

import appCss from '@kijk/ui/globals.css?url';

interface RootRouteContext {
  queryClient: QueryClient;
  auth: AuthGateway;
}

/** One web app: an SSR document around public routes and the client-rendered private application. */
export const Route = createRootRouteWithContext<RootRouteContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Kijk – resources and budgets' },
      { name: 'description', content: 'Track resources and plan budgets, privately or together in shared spaces.' },
      { name: 'color-scheme', content: 'light dark' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'manifest', href: '/app.webmanifest' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/light/apple-touch-icon.png' },
    ],
  }),
  shellComponent: RootDocument,
  component: RootPage,
  pendingComponent: InitLoader,
});

interface RootDocumentProps {
  children: ReactNode;
}

function RootDocument({ children }: RootDocumentProps) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const nonce = useRouter().options.ssr?.nonce;
  const needsAuth = pathname !== '/' && !isLegalPage(pathname);
  return (
    <html lang='en' suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} nonce={nonce} />
      </head>
      <body>
        {needsAuth ? <WebAuthProvider nonce={nonce}>{children}</WebAuthProvider> : children}
        <Scripts />
      </body>
    </html>
  );
}

function RootPage() {
  const { queryClient } = Route.useRouteContext();
  return (
    <App queryClient={queryClient}>
      <div className='flex min-h-svh flex-1 flex-col'>
        <Outlet />
      </div>
      <ClientOnly>
        <Favicon />
        <Suspense>
          <RootDevtools />
        </Suspense>
        <AnalyticsTracker />
      </ClientOnly>
    </App>
  );
}
