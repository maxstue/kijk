import { cn } from 'cn';
import type { ComponentProps } from 'react';

interface PageToolbarProps extends ComponentProps<'div'> {}
interface PageToolbarControlsProps extends ComponentProps<'div'> {}
interface PageToolbarActionsProps extends ComponentProps<'div'> {}

/**
 * Shared responsive layout; callers compose controls and actions with ordinary UI components. On a phone the actions
 * are above the controls; `max-sm:order-none` on them puts them behind the first controls in the same row.
 */
function PageToolbar({ className, children, ...props }: PageToolbarProps) {
  return (
    <div data-slot='page-toolbar' className={cn('@container/toolbar', className)} {...props}>
      <div className='flex flex-wrap items-start gap-x-2 gap-y-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-4'>
        {children}
      </div>
    </div>
  );
}

function PageToolbarControls({ className, ...props }: PageToolbarControlsProps) {
  return (
    <div
      data-slot='page-toolbar-controls'
      className={cn('flex min-w-0 flex-wrap items-center gap-2 max-sm:w-full', className)}
      {...props}
    />
  );
}

function PageToolbarActions({ className, ...props }: PageToolbarActionsProps) {
  return (
    <div
      data-slot='page-toolbar-actions'
      className={cn(
        'ml-auto flex items-center justify-end gap-2 max-sm:order-first max-sm:flex-wrap sm:col-start-2 sm:row-start-1',
        className,
      )}
      {...props}
    />
  );
}

export { PageToolbar, PageToolbarControls, PageToolbarActions };
