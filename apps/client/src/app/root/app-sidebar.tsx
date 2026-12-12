import { Sidebar, SidebarContent, SidebarHeader } from '@kijk/ui/components/sidebar';
import { useRouterState } from '@tanstack/react-router';
import * as React from 'react';

import { AccountMenu } from '@/app/root/account-menu';
import { NavMain } from '@/app/root/nav-main';
import { SettingsNav } from '@/app/root/settings-nav';

interface Props extends React.ComponentProps<typeof Sidebar> {
  inbox: React.ReactNode;
}

/** Main sidebar with navigation and the account menu. */
export function AppSidebar({ inbox, ...props }: Props) {
  const isSettingsRoute = useRouterState({
    select: (state) => state.location.pathname.startsWith('/settings'),
  });

  return (
    <Sidebar data-guide='navigation' variant='inset' {...props}>
      <SidebarHeader>
        <AccountMenu />
      </SidebarHeader>
      <SidebarContent>{isSettingsRoute ? <SettingsNav /> : <NavMain inbox={inbox} />}</SidebarContent>
    </Sidebar>
  );
}
