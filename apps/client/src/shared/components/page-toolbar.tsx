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

/** What narrows or arranges the content; on phones, the buttons after the first control are on the right. */
function PageToolbarControls({ className, ...props }: PageToolbarControlsProps) {
  return (
    <div
      data-slot='page-toolbar-controls'
      className={cn(
        'flex min-w-0 flex-wrap items-center gap-2 only:col-span-full max-sm:gap-1 max-md:[&>:first-child]:mr-auto',
        className,
      )}
      {...props}
    />
  );
}

/**
 * What can be done on a page: one main action, and a menu for all others so that they fit on a phone. They are in the
 * app header, or beside the controls where there is no header.
 */
function PageToolbarActions({ className, ...props }: PageToolbarActionsProps) {
  const headerSlot = useHeaderActionsSlot();
  const actions = (
    <div
      data-slot='page-toolbar-actions'
      className={cn('col-start-2 row-start-1 flex items-center justify-end gap-2', className)}
      {...props}
    />
  );
  if (headerSlot === undefined) {
    return actions;
  }
  return headerSlot && createPortal(actions, headerSlot);
}

/** Text of an action beside its icon; on phones only screen readers get it. */
function PageActionLabel({ className, ...props }: PageActionLabelProps) {
  return <span className={cn('in-data-[slot=page-toolbar-actions]:max-md:sr-only', className)} {...props} />;
}

export { PageToolbar, PageToolbarControls, PageToolbarActions, PageActionLabel };
