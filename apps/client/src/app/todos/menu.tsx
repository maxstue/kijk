import { Button } from '@kijk/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { MoreHorizontal, Pencil, SkipForward, Trash2 } from 'lucide-react';

import type { TodoSelection } from '@/app/todos/types';

interface Props {
  className?: string;
  disabled?: boolean;
  id: string;
  name: string;
  onSelect: (selection: TodoSelection) => void;
  /** Leaves out the open date; only the open date of a repeating todo can be skipped. */
  onSkip?: () => void;
}

/** The less frequent actions of a todo. */
export function TodoMenu({ className, disabled, id, name, onSelect, onSkip }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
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
        <DropdownMenuItem onClick={() => onSelect({ action: 'edit', id, name })}>
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant='destructive' onClick={() => onSelect({ action: 'delete', id, name })}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
