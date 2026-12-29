import type { Todo } from '@kijk/api/todos/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@kijk/ui/components/table';

import { formatDay, formatNames, formatRepeat } from '@/app/todos/helpers';
import { TodoMenu } from '@/app/todos/menu';
import { Person } from '@/app/todos/person';
import type { TodoSelection } from '@/app/todos/types';
import { useTodoActions } from '@/app/todos/use-actions';

interface Props {
  canManage: boolean;
  onSelect: (selection: TodoSelection) => void;
  todos: Todo[];
  today: string;
}

/** All todos with their repetition and next date; smaller screens show the details below the name. */
export function TodoList({ canManage, onSelect, today, todos }: Props) {
  const { skip } = useTodoActions();
  return (
    <div className='min-w-0 rounded-xl border'>
      <Table aria-label='Todos'>
        <TableHeader>
          <TableRow>
            <TableHead className='px-4'>Todo</TableHead>
            <TableHead className='max-md:hidden'>Repeats</TableHead>
            <TableHead className='max-md:hidden'>Who</TableHead>
            <TableHead className='max-md:hidden'>Next up</TableHead>
            <TableHead className='max-sm:pr-4 max-sm:text-right'>Next date</TableHead>
            {canManage && (
              <TableHead className='w-px pr-4'>
                <span className='sr-only'>Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {todos.map(({ assignees, dueOn, id, isOverdue, name, nextPerson, repeat }) => (
            <TableRow key={id}>
              <TableCell className='w-full max-w-0 px-4 py-3 whitespace-normal md:w-1/3'>
                <span className='font-medium break-words'>{name}</span>
                <span className='text-muted-foreground block text-xs md:hidden'>
                  {formatRepeat(repeat)} · {nextPerson?.name ?? 'Anyone'}
                </span>
              </TableCell>
              <TableCell className='max-md:hidden'>{formatRepeat(repeat)}</TableCell>
              <TableCell className='whitespace-normal max-md:hidden'>
                {assignees.length > 0 ? formatNames(assignees.map((person) => person.name)) : 'Anyone'}
                {assignees.length > 1 && <span className='text-muted-foreground'> · in turns</span>}
              </TableCell>
              <TableCell className='max-md:hidden'>
                {nextPerson ? <Person person={nextPerson} /> : <span className='text-muted-foreground'>Anyone</span>}
              </TableCell>
              <TableCell className='max-sm:pr-4 max-sm:text-right'>
                {dueOn && (dueOn === today ? 'Today' : formatDay(dueOn))}
                {isOverdue && <span className='text-destructive block text-xs'>Overdue</span>}
              </TableCell>
              {canManage && dueOn && (
                <TableCell className='w-px pr-4'>
                  <TodoMenu
                    id={id}
                    name={name}
                    onSelect={onSelect}
                    onSkip={repeat ? () => void skip({ dueOn, id, name }) : undefined}
                  />
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
