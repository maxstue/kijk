import { zodResolver } from '@hookform/resolvers/zod';
import * as todosOptions from '@kijk/api/todos/options';
import { useMutation } from '@tanstack/react-query';
import { parseISO } from 'date-fns';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { DateField, FormButtons, NameField } from '@/app/todos/form-fields';
import { PeopleField } from '@/app/todos/people-field';
import { RepeatField } from '@/app/todos/repeat-field';
import type { CreateTodoValues } from '@/app/todos/schemas';
import { createTodoSchema } from '@/app/todos/schemas';
import { Form } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { getToday, toDay } from '@/shared/utils/days';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  onClose: () => void;
}

/** Form to add a todo; it belongs into a dialog. */
export function TodoCreateForm({ onClose }: Props) {
  const { isPending, mutate } = useMutation(todosOptions.createMutationOptions(useSpaceId()));
  const form = useForm<CreateTodoValues>({
    defaultValues: { assigneeIds: [], dueOn: parseISO(getToday()), name: '', repeat: null },
    resolver: zodResolver(createTodoSchema),
  });

  function onSubmit({ dueOn, ...values }: CreateTodoValues) {
    mutate(
      { ...values, dueOn: toDay(dueOn) },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Todo added');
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
        <PeopleField />
        <FormButtons isPending={isPending} label='Add' />
      </form>
    </Form>
  );
}
