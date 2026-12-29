import { SpacePermissions } from '@kijk/api/spaces/permissions';
import * as todosOptions from '@kijk/api/todos/options';
import { Button } from '@kijk/ui/components/button';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';

import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { useToday } from '@/shared/hooks/use-today';

interface Props {
  spaceId: string;
}

/** One-line hint at the todos of the household that are due. */
export function DueTodos({ spaceId }: Props) {
  const canView = useSpacePermission(SpacePermissions.todos.view);
  const today = useToday();
  const { data: todos } = useQuery({ ...todosOptions.dueQueryOptions(spaceId, today), enabled: canView });
  // The hint is optional, so it has no loading or error state.
  if (!canView || !todos || todos.length === 0) {
    return null;
  }

  return (
    <section
      aria-label='Due todos'
      className='flex items-center justify-between gap-4 rounded-lg border py-2 pr-2 pl-4 text-sm'
    >
      <p className='min-w-0 truncate'>
        <span className='font-medium'>{todos.length === 1 ? '1 todo today: ' : `${todos.length} todos today: `}</span>
        <span className='text-muted-foreground'>
          {todos
            .map(({ isMine, name, personName }) => {
              const person = isMine ? 'you' : personName;
              return person ? `${name} (${person})` : name;
            })
            .join(', ')}
        </span>
      </p>
      <Button
        nativeButton={false}
        render={<Link params={{ spaceId }} to='/$spaceId/todos' />}
        size='sm'
        variant='outline'
      >
        Open todos
      </Button>
    </section>
  );
}
