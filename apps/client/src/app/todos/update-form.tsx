import { zodResolver } from '@hookform/resolvers/zod';
import * as todosOptions from '@kijk/api/todos/options';
import type { Todo } from '@kijk/api/todos/types';
import { useMutation } from '@tanstack/react-query';
import { parseISO } from 'date-fns';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { DateField, FormButtons, NameField } from '@/app/todos/form-fields';
import { PeopleField } from '@/app/todos/people-field';
import { RepeatField } from '@/app/todos/repeat-field';
import type { UpdateTodoValues } from '@/app/todos/schemas';
import { updateTodoSchema } from '@/app/todos/schemas';
import { Form } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { getToday, toDay } from '@/shared/utils/days';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  todo: Todo;
  onClose: () => void;
}

/** Form to change a todo; it belongs into a dialog. */
export function TodoUpdateForm({ onClose, todo }: Props) {
  const { isPending, mutate } = useMutation(todosOptions.updateMutationOptions(useSpaceId()));
  // What the user saw when they opened the form, even if the todo is loaded again meanwhile.
  const [defaultValues] = useState(() => getDefaultValues(todo));
  const form = useForm<UpdateTodoValues>({ defaultValues, resolver: zodResolver(updateTodoSchema) });

  function onSubmit({ dueOn, ...values }: UpdateTodoValues) {
    mutate(
      { id: todo.id, todo: { ...values, currentDueOn: toDay(defaultValues.dueOn), dueOn: toDay(dueOn) } },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Todo updated');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='grid gap-2' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <NameField />
        <div className='grid gap-x-4 gap-y-2 sm:grid-cols-2'>
          <DateField />
          <RepeatField />
        </div>
        <PeopleField turns={getTurns(todo)} />
        <FormButtons disabled={!form.formState.isDirty} isPending={isPending} label='Save' />
      </form>
    </Form>
  );
}

/** The people of the todo, starting with whose turn it is. */
function getTurns({ assignees, nextPerson }: Todo) {
  const ids = assignees.map(({ id }) => id);
  const next = ids.indexOf(nextPerson?.id ?? '');
  return [...ids.slice(next), ...ids.slice(0, next)];
}

function getDefaultValues({ assignees, dueOn, name, repeat }: Todo): UpdateTodoValues {
  return {
    assigneeIds: assignees.map(({ id }) => id),
    dueOn: parseISO(dueOn ?? getToday()),
    name,
    repeat: repeat && { interval: Number(repeat.interval), unit: repeat.unit },
  };
}
