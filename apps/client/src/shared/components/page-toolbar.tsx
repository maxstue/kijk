import { useIsMobile } from '@kijk/core/hooks/use-mobile';
import { cn } from 'cn';
import type { ComponentProps } from 'react';
import { createPortal } from 'react-dom';

import { useHeaderActionsSlot } from '@/shared/components/header-actions';

interface PageToolbarProps extends ComponentProps<'div'> {}
interface PageToolbarControlsProps extends ComponentProps<'div'> {}
interface PageToolbarActionsProps extends ComponentProps<'div'> {}
interface PageActionLabelProps extends ComponentProps<'span'> {}

/** Shared responsive layout; callers compose controls and actions with ordinary UI components. */
function PageToolbar({ className, ...props }: PageToolbarProps) {
  return (
    <div
      data-slot='page-toolbar'
      className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 empty:hidden', className)}
      {...props}
    />
  );
}

function PageToolbarControls({ className, ...props }: PageToolbarControlsProps) {
  return (
    <div
      data-slot='page-toolbar-controls'
      className={cn('flex min-w-0 flex-wrap items-center gap-2 max-md:col-span-full max-sm:gap-1', className)}
      {...props}
    />
  );
}

/** The actions of a page: beside its controls, on phones in the app header. */
function PageToolbarActions({ className, ...props }: PageToolbarActionsProps) {
  const isMobile = useIsMobile();
  const headerSlot = useHeaderActionsSlot();
  const actions = (
    <div
      data-slot='page-toolbar-actions'
      className={cn('col-start-2 row-start-1 flex items-center justify-end gap-2', className)}
      {...props}
    />
  );
  return isMobile && headerSlot ? createPortal(actions, headerSlot) : actions;
}

/** Text of an action beside its icon; on small screens only screen readers get it. */
function PageActionLabel({ className, ...props }: PageActionLabelProps) {
  return <span className={cn('in-data-[slot=page-toolbar-actions]:max-lg:sr-only', className)} {...props} />;
}

export { PageToolbar, PageToolbarControls, PageToolbarActions, PageActionLabel };
