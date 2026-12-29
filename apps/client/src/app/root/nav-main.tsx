import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@kijk/ui/components/sidebar';
import { Link, useMatchRoute } from '@tanstack/react-router';
import { cn } from 'cn';
import type { ReactNode } from 'react';

import { CommandMenu } from '@/app/root/command-menu';
import { DueTodosBadge } from '@/app/root/due-todos-badge';
import { useNavGroups } from '@/app/root/use-nav-groups';
import { useNavigationSpaceId } from '@/shared/hooks/use-active-space';

interface Props {
  inbox: ReactNode;
}

/** Main navigation of the sidebar: the command menu followed by one group per area. */
export function NavMain({ inbox }: Props) {
  const spaceId = useNavigationSpaceId();
  const navGroups = useNavGroups();
  const matchRoute = useMatchRoute();
  // Only the closest entry is highlighted, including on pages below it that have no entry of their own.
  const activeUrl = navGroups
    .flatMap((group) => group.items.map((item) => item.url))
    .filter((url) => matchRoute({ to: url, params: { spaceId }, fuzzy: true }))
    .sort((left, right) => right.length - left.length)[0];
  return (
    <>
      <SidebarGroup>
        <SidebarGroupContent className='flex items-center gap-1'>
          <CommandMenu />
          {inbox}
        </SidebarGroupContent>
      </SidebarGroup>

      {navGroups.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {group.items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    render={
                      <Link
                        data-guide={`nav-${item.url.split('/').at(-1) === '$spaceId' ? 'dashboard' : item.url.split('/').at(-1)}`}
                        activeOptions={{ exact: item.url !== activeUrl }}
                        className={cn(!item.isActive && 'cursor-not-allowed')}
                        disabled={!item.isActive || !spaceId}
                        params={{ spaceId }}
                        to={item.url}
                        activeProps={{
                          className: 'bg-primary text-primary-foreground',
                        }}
                      />
                    }
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                  {spaceId && item.url === '/$spaceId/todos' && (
                    <DueTodosBadge isActive={item.url === activeUrl} spaceId={spaceId} />
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}
