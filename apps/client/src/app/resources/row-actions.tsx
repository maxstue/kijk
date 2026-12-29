import { AlertDialog } from '@kijk/ui/components/alert-dialog';
import { Button } from '@kijk/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@kijk/ui/components/tooltip';
import { useNavigate } from '@tanstack/react-router';
import type { Row } from '@tanstack/react-table';
import type { LucideIcon } from 'lucide-react';
import { Copy, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { ResourceTypeDeleteContent } from '@/app/resources/delete-content';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { DataTableFeatures } from '@/shared/lib/table-features';
import { CreatorTypes, type CreatorType, type Resource } from '@/shared/types/domain';
interface DataTableRowActionsProps {
  canManage: boolean;
  row: Row<DataTableFeatures, Resource>;
}

/** Row menu of the resource table: copy name, edit and delete. System resources and missing permissions disable editing. */
export function ResourceTypeRowActions({ canManage, row }: DataTableRowActionsProps) {
  const spaceId = useSpaceId();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const navigate = useNavigate();
  const resourceType = row.original;
  const managementRestriction = getManagementRestriction(resourceType.creatorType, canManage);
  const managementActionsDisabled = managementRestriction !== undefined;

  const handleCopyName = async () => {
    await navigator.clipboard.writeText(resourceType.name);
    toast(`Successfully copied: ${resourceType.name}`);
  };

  const handleCloseDeleteDialog = () => setShowDeleteDialog(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={`Actions for ${resourceType.name}`}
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
            <DropdownMenuItem onClick={handleCopyName}>
              <Copy /> Copy name
            </DropdownMenuItem>
            <ResourceManagementMenuItem
              disabled={managementActionsDisabled}
              icon={Pencil}
              label='Edit'
              tooltip={managementRestriction ?? 'Edit resource'}
              onClick={() =>
                navigate({
                  to: '/$spaceId/consumptions/resources/$resourceId',
                  params: { spaceId: spaceId, resourceId: resourceType.id },
                  search: (previous) => previous,
                })
              }
            />
            <DropdownMenuSeparator />
            <ResourceManagementMenuItem
              disabled={managementActionsDisabled}
              icon={Trash2}
              label='Delete'
              tooltip={managementRestriction ?? 'Delete resource'}
              variant='destructive'
              onClick={() => setShowDeleteDialog(true)}
            />
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <ResourceTypeDeleteContent resourceType={resourceType} onClose={handleCloseDeleteDialog} />
      </AlertDialog>
    </>
  );
}

function getManagementRestriction(creatorType: CreatorType, canManage: boolean) {
  if (creatorType === CreatorTypes.SYSTEM) {
    return 'System resources are read-only.';
  }

  if (!canManage) {
    return 'Your role in this space does not allow managing resources.';
  }
}

interface ResourceManagementMenuItemProps {
  disabled: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  tooltip: string;
  variant?: 'default' | 'destructive';
}

function ResourceManagementMenuItem({
  icon: Icon,
  disabled,
  label,
  onClick,
  tooltip,
  variant,
}: ResourceManagementMenuItemProps) {
  return (
    <Tooltip>
      <TooltipTrigger render={<div className={disabled ? 'cursor-not-allowed' : undefined} />}>
        <DropdownMenuItem disabled={disabled} variant={variant} onClick={onClick}>
          <Icon /> {label}
        </DropdownMenuItem>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}
