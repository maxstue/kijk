import * as todosOptions from '@kijk/api/todos/options';
import type { TodoCompletion } from '@kijk/api/todos/types';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { formatDay } from '@/app/todos/helpers';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { getToday } from '@/shared/utils/days';
import { showErrorToast } from '@/shared/utils/error-toast';

/** The next date of a todo. */
interface TodoDate {
  dueOn: string;
  id: string;
  name: string;
}

/** Completes, skips and reopens todos; a toast offers to undo it, because the todo moves away at once. */
export function useTodoActions() {
  const spaceId = useSpaceId();
  const completeMutation = useMutation(todosOptions.completeMutationOptions(spaceId));
  const skipMutation = useMutation(todosOptions.skipMutationOptions(spaceId));
  const reopenMutation = useMutation(todosOptions.reopenMutationOptions(spaceId));

  async function reopen(id: string, completionId: string) {
    try {
      await reopenMutation.mutateAsync({ completionId, id });
    } catch (error) {
      showError(error);
    }
  }

  async function complete({ dueOn, id, name }: TodoDate) {
    try {
      const completion = await completeMutation.mutateAsync({ completion: { dueOn, today: getToday() }, id });
      showUndo(`Done: ${name}`, id, completion);
    } catch (error) {
      showError(error);
    }
  }

  async function skip({ dueOn, id, name }: TodoDate) {
    try {
      const completion = await skipMutation.mutateAsync({ id, skip: { dueOn, today: getToday() } });
      showUndo(`Skipped: ${name}`, id, completion);
    } catch (error) {
      showError(error);
    }
  }

  function showUndo(title: string, id: string, { id: completionId, nextDueOn }: TodoCompletion) {
    toast.success(title, {
      action: { label: 'Undo', onClick: () => void reopen(id, completionId) },
      description: nextDueOn ? `Next on ${formatDay(nextDueOn)}` : undefined,
    });
  }

  return { complete, reopen, skip };
}

function showError(error: unknown) {
  if (error instanceof Error) {
    showErrorToast(error);
  }
}
