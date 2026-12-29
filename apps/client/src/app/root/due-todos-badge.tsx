import { SpacePermissions } from '@kijk/api/spaces/permissions';
import * as todosOptions from '@kijk/api/todos/options';
import { SidebarMenuBadge } from '@kijk/ui/components/sidebar';
import { useQuery } from '@tanstack/react-query';

import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { useToday } from '@/shared/hooks/use-today';

interface Props {
  /** Whether the todos page is open, whose navigation entry has another background. */
  isActive: boolean;
  spaceId: string;
}

/** The number of due todos in the navigation. */
export function DueTodosBadge({ isActive, spaceId }: Props) {
  const canView = useSpacePermission(SpacePermissions.todos.view);
  const today = useToday();
  const { data: todos } = useQuery({ ...todosOptions.dueQueryOptions(spaceId, today), enabled: canView });
  if (!canView || !todos || todos.length === 0) {
    return null;
  }

  return (
    <SidebarMenuBadge className={isActive ? 'text-primary-foreground' : undefined}>
      {todos.length}
      <span className='sr-only'> due</span>
    </SidebarMenuBadge>
  );
}
