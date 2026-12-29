import { toast } from 'sonner';

/** Shows why a request failed; can be passed as `onError` of a mutation. */
export function showErrorToast(error: unknown) {
  const { message, name } = error instanceof Error ? error : new Error('Please try again.');
  toast.error(name, { description: message });
}
