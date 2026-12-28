import * as usersOptions from '@kijk/api/users/options';
import { isReadyCurrentUser } from '@kijk/api/users/types';
import { SidebarInset, SidebarProvider } from '@kijk/ui/components/sidebar';
import { Outlet, createFileRoute, redirect, useParams, useSearch } from '@tanstack/react-router';
import { useState } from 'react';

import { GuideLauncher } from '@/app/guide/launcher';
import { InboxPopover } from '@/app/inbox/popover';
import { AnalyticsBanner } from '@/app/root/analytics-banner';
import { AppSidebar } from '@/app/root/app-sidebar';
import { SiteHeader } from '@/app/root/site-header';
import { HeaderActionsProvider } from '@/shared/components/header-actions';
import { InitLoader } from '@/shared/components/ui/loaders/init-loader';

/** App layout with sidebar and header for onboarded users; redirects to `/welcome` while onboarding is pending. */
export const Route = createFileRoute('/_authenticated/_app')({
  beforeLoad: async ({ context: { queryClient } }) => {
    const currentUser = await queryClient.query({ ...usersOptions.meQueryOptions(), staleTime: 'static' });
    if (!isReadyCurrentUser(currentUser)) {
      throw redirect({ replace: true, to: '/welcome' });
    }
    // Known before the first render, so switched-off parts never flash up; a failed request leaves them visible.
    await queryClient.prefetchQuery(usersOptions.featuresQueryOptions());
  },
  component: AppLayout,
  pendingComponent: InitLoader,
  pendingMinMs: 100,
  pendingMs: 50,
});

function AppLayout() {
  const [autoGuideAvailable, setAutoGuideAvailable] = useState(true);
  const { spaceId } = useParams({ strict: false });
  const { introduction } = useSearch({ strict: false });
  return (
    <SidebarProvider className='h-svh overflow-hidden'>
      <AppSidebar inbox={<InboxPopover />} />
      <SidebarInset className='h-svh min-h-0 overflow-y-auto md:peer-data-[variant=inset]:h-[calc(100svh-(--spacing(4)))]'>
        <HeaderActionsProvider>
          <SiteHeader />
          <div className='p-4'>
            <Outlet />
          </div>
        </HeaderActionsProvider>
      </SidebarInset>
      {spaceId && (
        <GuideLauncher
          key={spaceId}
          spaceId={spaceId}
          request={introduction}
          autoOpen={autoGuideAvailable}
          onAutoOpenHandled={() => setAutoGuideAvailable(false)}
        />
      )}
      <AnalyticsBanner />
    </SidebarProvider>
  );
}
