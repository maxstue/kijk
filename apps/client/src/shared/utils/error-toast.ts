import { toast } from 'sonner';

/** Shows why a request failed; can be passed as `onError` of a mutation. */
export function showErrorToast(error: Error) {
  toast.error(error.name, { description: error.message });
}
