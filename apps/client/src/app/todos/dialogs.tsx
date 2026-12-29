import * as todosOptions from '@kijk/api/todos/options';
import { AlertDialog } from '@kijk/ui/components/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';

import type { TodoSelection } from '@/app/todos/types';
import { TodoUpdateForm } from '@/app/todos/update-form';
import { DeleteConfirmation } from '@/shared/components/delete-confirmation';
import { LoadingError } from '@/shared/components/loading-error';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { getToday } from '@/shared/utils/days';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  selection: TodoSelection | null;
  onClose: () => void;
}

/** The dialogs to change and delete the selected todo. */
export function TodoDialogs({ onClose, selection }: Props) {
  if (!selection) {
    return null;
  }

  const onOpenChange = (open: boolean) => {
    if (!open) {
      onClose();
    }
  };
  if (selection.action === 'delete') {
    return (
      <AlertDialog open onOpenChange={onOpenChange}>
        <DeleteTodo id={selection.id} name={selection.name} onClose={onClose} />
      </AlertDialog>
    );
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        <EditTodo id={selection.id} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

interface TodoDialogProps {
  id: string;
  onClose: () => void;
}

function EditTodo({ id, onClose }: TodoDialogProps) {
  const { data: todo, isError, refetch } = useQuery(todosOptions.byIdQueryOptions(useSpaceId(), id, getToday()));
  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit todo</DialogTitle>
        <DialogDescription>A new date also moves all later ones.</DialogDescription>
      </DialogHeader>
      {todo && <TodoUpdateForm todo={todo} onClose={onClose} />}
      {!todo &&
        (isError ? (
          <LoadingError message='The todo could not be loaded.' onRetry={() => void refetch()} />
        ) : (
          <Loader className='size-6' />
        ))}
    </>
  );
}

interface DeleteTodoProps extends TodoDialogProps {
  name: string;
}

function DeleteTodo({ id, name, onClose }: DeleteTodoProps) {
  const { isPending, mutate } = useMutation(todosOptions.deleteMutationOptions(useSpaceId()));
  return (
    <DeleteConfirmation
      description='This permanently deletes the todo with all its dates, including the ones that are done.'
      isPending={isPending}
      title={`Delete ${name}?`}
      onConfirm={() =>
        mutate(id, {
          onError: showErrorToast,
          onSuccess: () => {
            toast.success('Todo deleted');
            onClose();
          },
        })
      }
    />
  );
}
