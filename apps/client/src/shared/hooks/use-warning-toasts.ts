import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

/** A warning that is shown as toast when `active` becomes true. */
export interface WarningToast {
  /** A stable id; the toast is dismissed once the warning is no longer active. */
  id: string;
  active: boolean;
  title: string;
  description: string;
}

/**
 * Shared warning logic for reached limits and exceeded budgets: shows a dismissible warning toast when a warning
 * becomes active while the component is mounted, for example after a new entry, and dismisses it once the warning is
 * resolved. Warnings that are already active at first are not repeated on every visit; the pages show their state
 * themselves.
 */
export function useWarningToasts(warnings: WarningToast[]) {
  /** Whether each known warning was active before. */
  const previous = useRef(new Map<string, boolean>());
  useEffect(() => {
    const current = new Map(warnings.map(({ active, id }) => [id, active]));
    for (const [id, wasActive] of previous.current) {
      if (wasActive && !current.get(id)) {
        toast.dismiss(id);
      }
    }
    for (const { active, description, id, title } of warnings) {
      if (active && previous.current.get(id) === false) {
        toast.warning(title, { closeButton: true, description, dismissible: true, duration: 5_000, id });
      }
    }
    previous.current = current;
  }, [warnings]);

  useEffect(
    () => () => {
      for (const [id, wasActive] of previous.current) {
        if (wasActive) {
          toast.dismiss(id);
        }
      }
      previous.current.clear();
    },
    [],
  );
}
