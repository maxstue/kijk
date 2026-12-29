import { queryKeys } from '@kijk/api/query-keys';
import { Button } from '@kijk/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { useIsMutating } from '@tanstack/react-query';
import { MoreHorizontal, Pencil, SkipForward, Trash2 } from 'lucide-react';

import type { TodoSelection } from '@/app/todos/types';
import { useSpaceId } from '@/shared/hooks/use-active-space';

interface Props {
  className?: string;
  id: string;
  /** A done date has nothing left to change. */
  isDone?: boolean;
  name: string;
  onSelect: (selection: TodoSelection) => void;
  /** Leaves out the open date; only the open date of a repeating todo can be skipped. */
  onSkip?: () => void;
}

/** The less frequent actions of a todo. */
export function TodoMenu({ className, id, isDone = false, name, onSelect, onSkip }: Props) {
  // Includes the actions of this menu, so a todo is never changed twice at the same time.
  const isChanging = useIsMutating({ mutationKey: queryKeys.todos.mutations(useSpaceId()) }) > 0;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={isChanging}
        render={
          <Button
            aria-label={`Actions for ${name}`}
            className={className}
            size='icon-sm'
            title='Actions'
            variant='ghost'
          />
        }
      >
        <MoreHorizontal className='text-muted-foreground' />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-40'>
        {onSkip && (
          <DropdownMenuItem onClick={onSkip}>
            <SkipForward /> Skip this time
          </DropdownMenuItem>
        )}
        {!isDone && (
          <>
            <DropdownMenuItem onClick={() => onSelect({ action: 'edit', id, name })}>
              <Pencil /> Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem variant='destructive' onClick={() => onSelect({ action: 'delete', id, name })}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
