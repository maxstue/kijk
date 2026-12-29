import type { Category } from '@kijk/api/categories/types';
import { AlertDialog } from '@kijk/ui/components/alert-dialog';
import { Button } from '@kijk/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@kijk/ui/components/tooltip';
import type { Row } from '@tanstack/react-table';
import type { LucideIcon } from 'lucide-react';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { CategoryDeleteContent } from '@/app/categories/delete-content';
import { CategoryUpdateForm } from '@/app/categories/update-form';
import type { DataTableFeatures } from '@/shared/lib/table-features';

interface Props {
  canConfigure: boolean;
  row: Row<DataTableFeatures, Category>;
}

/** Row menu of the category table: update and delete. System categories and missing permissions disable both. */
export function CategoryRowActions({ canConfigure, row }: Props) {
  const [showUpdateDialog, setShowUpdateDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const category = row.original;
  const restriction = getManagementRestriction(category, canConfigure);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={`Actions for ${category.name}`}
              className='text-muted-foreground'
              size='icon-sm'
              title='Actions'
              variant='ghost'
            />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end'>
          <DropdownMenuGroup>
            <CategoryMenuItem
              icon={Pencil}
              label='Edit'
              restriction={restriction}
              tooltip='Edit category'
              onClick={() => setShowUpdateDialog(true)}
            />
            <DropdownMenuSeparator />
            <CategoryMenuItem
              icon={Trash2}
              label='Delete'
              restriction={restriction}
              tooltip='Delete category'
              variant='destructive'
              onClick={() => setShowDeleteDialog(true)}
            />
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={showUpdateDialog} onOpenChange={setShowUpdateDialog}>
        <DialogContent>
          <div className='max-h-[calc(100vh-5rem)] space-y-6 overflow-y-auto'>
            <DialogHeader>
              <DialogTitle>Update {category.name}</DialogTitle>
              <DialogDescription>The kind of a category with budgets cannot be changed.</DialogDescription>
            </DialogHeader>
            <CategoryUpdateForm category={category} onClose={() => setShowUpdateDialog(false)} />
          </div>
        </DialogContent>
      </Dialog>
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <CategoryDeleteContent category={category} onClose={() => setShowDeleteDialog(false)} />
      </AlertDialog>
    </>
  );
}

function getManagementRestriction(category: Category, canConfigure: boolean) {
  if (category.creatorType === 'System') {
    return 'Default categories are read-only.';
  }

  if (!canConfigure) {
    return 'Your role in this space does not allow managing categories.';
  }
}

interface CategoryMenuItemProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  restriction: string | undefined;
  tooltip: string;
  variant?: 'default' | 'destructive';
}

function CategoryMenuItem({ icon: Icon, label, onClick, restriction, tooltip, variant }: CategoryMenuItemProps) {
  const disabled = restriction !== undefined;

  return (
    <Tooltip>
      <TooltipTrigger render={<div className={disabled ? 'cursor-not-allowed' : undefined} />}>
        <DropdownMenuItem disabled={disabled} variant={variant} onClick={onClick}>
          <Icon /> {label}
        </DropdownMenuItem>
      </TooltipTrigger>
      <TooltipContent>{restriction ?? tooltip}</TooltipContent>
    </Tooltip>
  );
}
