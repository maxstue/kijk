import * as spacesOptions from '@kijk/api/spaces/options';
import { Toggle } from '@kijk/ui/components/toggle';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useFormContext } from 'react-hook-form';

import { formatNames } from '@/app/todos/helpers';
import { PersonAvatar } from '@/app/todos/person';
import type { TodoFormValues } from '@/app/todos/schemas';
import { FormDescription, FormField, FormItem } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';

interface Props {
  /** The people of a todo that exists already, starting with whose turn it is. */
  turns?: string[];
}

/** Who does the todo; several members take turns in the order in which they are chosen. */
export function PeopleField({ turns = [] }: Props) {
  const { control } = useFormContext<TodoFormValues>();
  const { data: members } = useSuspenseQuery(spacesOptions.membersQueryOptions(useSpaceId()));
  // Alone, there is nothing to choose.
  if (members.length < 2) {
    return null;
  }

  return (
    <FormField
      control={control}
      name='assigneeIds'
      render={({ field: { onChange, value } }) => (
        <FormItem>
          <fieldset className='grid gap-2'>
            <legend className='mb-2 text-sm font-medium'>Who</legend>
            <div className='flex flex-wrap gap-2'>
              {members.map(({ name, userId }) => (
                <Toggle
                  key={userId}
                  className='aria-pressed:border-primary max-w-full aria-pressed:bg-transparent'
                  pressed={value.includes(userId)}
                  variant='outline'
                  onPressedChange={(pressed) =>
                    onChange(pressed ? [...value, userId] : value.filter((id) => id !== userId))
                  }
                >
                  <PersonAvatar name={name} />
                  <span className='truncate'>{name}</span>
                  {value.includes(userId) && <Check />}
                </Toggle>
              ))}
            </div>
          </fieldset>
          <FormDescription aria-live='polite'>
            {describe(
              value.map((id) => ({ id, name: members.find(({ userId }) => userId === id)?.name ?? '' })),
              turns,
            )}
          </FormDescription>
        </FormItem>
      )}
    />
  );
}

function describe(people: Array<{ id: string; name: string }>, turns: string[]) {
  if (people.length === 0) {
    return 'Anyone can do it.';
  }
  if (people.length === 1) {
    return `${people[0].name} always does it.`;
  }
  // The API passes the turn on in the same way when someone is no longer assigned.
  const nextId = turns.find((turn) => people.some(({ id }) => id === turn));
  const next = people.find(({ id }) => id === nextId) ?? people[0];
  return `${formatNames(people.map(({ name }) => name))} take turns. ${next.name} is next.`;
}
