import type { TodoOccurrence } from '@kijk/api/todos/types';
import { Checkbox } from '@kijk/ui/components/checkbox';
import { cn } from 'cn';
import { useId, useOptimistic, useTransition } from 'react';

import { formatOverdue } from '@/app/todos/helpers';
import { TodoMenu } from '@/app/todos/menu';
import { Person } from '@/app/todos/person';
import type { TodoSelection } from '@/app/todos/types';
import { useTodoActions } from '@/app/todos/use-actions';

interface Props {
  canManage: boolean;
  item: TodoOccurrence;
  onSelect: (selection: TodoSelection) => void;
  today: string;
}

/** A todo on a day: a card in the columns of the week, a row in the list of days on smaller screens. */
export function Occurrence({ canManage, item, onSelect, today }: Props) {
  const labelId = useId();
  const { complete, reopen, skip } = useTodoActions();
  const [isPending, startTransition] = useTransition();
  const { completionId, dueOn, name, person, status, todoId: id } = item;
  const isDone = status === 'Done';
  const [isChecked, setIsChecked] = useOptimistic(isDone);
  const isNext = status === 'Open' || status === 'Overdue';
  const canToggle = canManage && !isPending && (isDone ? item.canReopen : isNext);

  function toggle() {
    startTransition(async () => {
      setIsChecked(!isDone);
      await (completionId ? reopen(id, completionId) : complete({ dueOn, id, name }));
    });
  }

  return (
    <li
      className='xl:bg-card grid grid-cols-1 gap-1 py-3 max-xl:border-b xl:rounded-lg xl:border xl:p-2.5'
      data-done={isDone || undefined}
    >
      <div className='flex gap-3 xl:gap-2'>
        <Checkbox
          aria-labelledby={labelId}
          checked={isChecked}
          className='mt-0.5'
          disabled={!canToggle}
          title={getToggleHint(item, canManage)}
          onCheckedChange={toggle}
        />
        <span
          id={labelId}
          className={cn('min-w-0 text-sm font-medium break-words', isDone && 'text-muted-foreground line-through')}
        >
          {name}
        </span>
      </div>
      <div className='flex min-h-8 items-center gap-1 max-xl:pl-7'>
        <div className='text-muted-foreground flex min-w-0 flex-1 flex-wrap items-center gap-x-2 text-xs'>
          {person ? <Person person={person} /> : <span>{isDone ? 'Done' : 'Anyone'}</span>}
          {status === 'Overdue' && <span className='text-destructive'>{formatOverdue(dueOn, today)}</span>}
        </div>
        {canManage && (!isDone || !item.isRepeating) && (
          <TodoMenu
            className='shrink-0 xl:-mr-1.5'
            id={id}
            isDone={isDone}
            name={name}
            onSelect={onSelect}
            onSkip={isNext && item.isRepeating ? () => startTransition(() => skip({ dueOn, id, name })) : undefined}
          />
        )}
      </div>
    </li>
  );
}

function getToggleHint({ canReopen, status }: TodoOccurrence, canManage: boolean) {
  if (!canManage) {
    return 'Your role in this space does not allow completing todos';
  }
  if (status === 'Planned') {
    return 'The date before has to be done first';
  }
  return status === 'Done' && !canReopen ? 'Only the latest completion can be undone' : undefined;
}
