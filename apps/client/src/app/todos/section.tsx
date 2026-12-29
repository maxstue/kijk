import * as spacesOptions from '@kijk/api/spaces/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import * as todosOptions from '@kijk/api/todos/options';
import { Button } from '@kijk/ui/components/button';
import { Card, CardContent } from '@kijk/ui/components/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@kijk/ui/components/dialog';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { CalendarDays, List, ListTodo, User } from 'lucide-react';
import { useState } from 'react';

import { TodoCreateForm } from '@/app/todos/create-form';
import { TodoDialogs } from '@/app/todos/dialogs';
import { getWeek } from '@/app/todos/helpers';
import { TodoList } from '@/app/todos/list';
import { PersonAvatar } from '@/app/todos/person';
import type { TodoSelection, TodosView } from '@/app/todos/types';
import { Week } from '@/app/todos/week';
import { WeekSwitcher } from '@/app/todos/week-switcher';
import { DisplayMenu, DisplayViews } from '@/shared/components/display-menu';
import { FilterMenu } from '@/shared/components/filter-menu';
import { PageAddButton } from '@/shared/components/page-header';
import { PageToolbar, PageToolbarActions, PageToolbarControls } from '@/shared/components/page-toolbar';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { useToday } from '@/shared/hooks/use-today';

const viewOptions = [
  { icon: CalendarDays, label: 'Week', value: 'week' },
  { icon: List, label: 'All todos', value: 'list' },
] as const;

interface TodosSearch {
  /** Only what this member does. */
  person?: string;
  view: TodosView;
  /** Any day of the shown week; the current one by default. */
  week?: string;
}

interface Props extends TodosSearch {
  onChange: (change: Partial<TodosSearch>) => void;
}

/** The household todos as a week or as a list of all. */
export function TodosSection({ onChange, person, view, week }: Props) {
  const spaceId = useSpaceId();
  const canManage = useSpacePermission(SpacePermissions.todos.manage);
  const { data: members } = useSuspenseQuery(spacesOptions.membersQueryOptions(spaceId));
  const [isAdding, setIsAdding] = useState(false);
  const [selection, setSelection] = useState<TodoSelection | null>(null);
  const today = useToday();
  const days = getWeek(week ?? today);

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <PageToolbar>
        <PageToolbarControls>
          {view === 'week' && <WeekSwitcher days={days} onChange={(day) => onChange({ week: day })} />}
          <FilterMenu
            filters={
              members.length > 1
                ? [
                    {
                      icon: User,
                      label: 'Person',
                      options: members.map(({ name, userId }) => ({
                        icon: <PersonAvatar name={name} />,
                        label: name,
                        value: userId,
                      })),
                      value: person,
                      onChange: (value) => onChange({ person: value }),
                    },
                  ]
                : []
            }
          />
          <DisplayMenu>
            <DisplayViews
              label='Todos view'
              options={viewOptions}
              value={view}
              onChange={(next) => onChange({ view: next })}
            />
          </DisplayMenu>
        </PageToolbarControls>
        <PageToolbarActions>
          <Dialog open={isAdding} onOpenChange={setIsAdding}>
            <DialogTrigger
              render={
                <PageAddButton
                  disabled={!canManage}
                  title={canManage ? undefined : 'Your role in this space does not allow managing todos'}
                />
              }
            >
              Add todo
            </DialogTrigger>
            <DialogContent className='sm:max-w-lg'>
              <DialogHeader>
                <DialogTitle>Add todo</DialogTitle>
                <DialogDescription>Choose several people to take turns.</DialogDescription>
              </DialogHeader>
              <TodoCreateForm onClose={() => setIsAdding(false)} />
            </DialogContent>
          </Dialog>
        </PageToolbarActions>
      </PageToolbar>
      {view === 'week' ? (
        <WeekContent canManage={canManage} days={days} person={person} today={today} onSelect={setSelection} />
      ) : (
        <ListContent canManage={canManage} person={person} today={today} onSelect={setSelection} />
      )}
      <TodoDialogs selection={selection} onClose={() => setSelection(null)} />
    </div>
  );
}

interface ContentProps {
  canManage: boolean;
  onSelect: (selection: TodoSelection) => void;
  person?: string;
  today: string;
}

interface WeekContentProps extends ContentProps {
  days: string[];
}

function WeekContent({ days, person, ...props }: WeekContentProps) {
  const query = { end: days[6], personId: person, start: days[0], today: props.today };
  const { data, isError, refetch } = useQuery(todosOptions.planQueryOptions(useSpaceId(), query));
  if (isError) {
    return <LoadingError onRetry={() => void refetch()} />;
  }
  return data?.length === 0 ? (
    <Empty title='Nothing planned this week' />
  ) : (
    <Week {...props} days={days} items={data ?? []} />
  );
}

function ListContent({ person, ...props }: ContentProps) {
  const { data, isError, refetch } = useQuery(
    todosOptions.listQueryOptions(useSpaceId(), { personId: person, today: props.today }),
  );
  if (isError) {
    return <LoadingError onRetry={() => void refetch()} />;
  }
  if (!data) {
    return <output>Loading todos…</output>;
  }
  return data.length === 0 ? <Empty title='No todos' /> : <TodoList {...props} todos={data} />;
}

interface LoadingErrorProps {
  onRetry: () => void;
}

function LoadingError({ onRetry }: LoadingErrorProps) {
  return (
    <div role='alert'>
      Todos could not be loaded.{' '}
      <Button variant='outline' onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

interface EmptyProps {
  title: string;
}

function Empty({ title }: EmptyProps) {
  return (
    <Card className='border-dashed'>
      <CardContent className='flex flex-col items-center gap-2 py-12 text-center'>
        <ListTodo className='text-muted-foreground size-8' />
        <p className='font-medium'>{title}</p>
        <p className='text-muted-foreground text-sm'>Add what has to be done at home, once or regularly.</p>
      </CardContent>
    </Card>
  );
}
