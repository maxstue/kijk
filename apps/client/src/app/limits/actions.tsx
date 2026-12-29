import type { Limit } from '@kijk/api/limits/types';
import { AlertDialog } from '@kijk/ui/components/alert-dialog';
import { Button } from '@kijk/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { History, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';

import { LimitDeleteContent } from './delete-content';
import { LimitHistoryContent } from './history';
import type { LimitActionsProps, LimitSelection } from './types';
import { LimitUpdateForm } from './update-form';

/** Shared actions for both list rows and cards. Dialog state belongs to the section. */
export function LimitActions({ limit, canPlan, onAction }: LimitActionsProps) {
  const permissionHint = canPlan ? undefined : 'Your role in this space does not allow planning limits';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`Actions for ${limit.name}`}
            className='text-muted-foreground'
            size='icon-sm'
            title='Actions'
            variant='ghost'
          />
        }
      >
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-44'>
        <DropdownMenuItem onClick={() => onAction({ id: limit.id, action: 'history' })}>
          <History /> History
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!canPlan}
          title={permissionHint}
          onClick={() => onAction({ id: limit.id, action: 'edit' })}
        >
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={!canPlan}
          title={permissionHint}
          variant='destructive'
          onClick={() => onAction({ id: limit.id, action: 'delete' })}
        >
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface LimitDialogsProps {
  limit?: Limit;
  selection: LimitSelection | null;
  onClose: () => void;
}

/** Stays mounted outside the view switch so open forms keep their state. */
export function LimitDialogs({ limit, selection, onClose }: LimitDialogsProps) {
  if (!limit || !selection) {
    return null;
  }

  return (
    <>
      <AlertDialog
        open={selection.action === 'delete'}
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
      >
        <LimitDeleteContent limit={limit} onClose={onClose} />
      </AlertDialog>
      <Dialog
        open={selection.action !== 'delete'}
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
      >
        {selection.action === 'history' ? (
          <LimitHistoryContent limit={limit} />
        ) : (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit consumption limit</DialogTitle>
              <DialogDescription>Update the target, its rooms, the period or the warning status.</DialogDescription>
            </DialogHeader>
            <LimitUpdateForm limit={limit} onClose={onClose} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
