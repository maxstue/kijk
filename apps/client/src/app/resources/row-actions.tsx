import { AlertDialog } from '@kijk/ui/components/alert-dialog';
import { Button } from '@kijk/ui/components/button';
import { Dialog } from '@kijk/ui/components/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@kijk/ui/components/tooltip';
import { useNavigate } from '@tanstack/react-router';
import type { Row } from '@tanstack/react-table';
import { MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { ResourceTypeDeleteContent } from '@/app/resources/delete-content';
import { ResourceMetersContent } from '@/app/resources/meters-content';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { DataTableFeatures } from '@/shared/lib/table-features';
import { CreatorTypes, type CreatorType, type Resource } from '@/shared/types/domain';

const missingPermission = 'Your role in this space does not allow managing resources.';

interface DataTableRowActionsProps {
  canManage: boolean;
  row: Row<DataTableFeatures, Resource>;
}

/**
 * Row menu of the resource table: copy name, edit, meters and delete. System resources and missing permissions disable
 * editing; meters belong to the space, so system resources have them too.
 */
export function ResourceTypeRowActions({ canManage, row }: DataTableRowActionsProps) {
  const spaceId = useSpaceId();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showMeters, setShowMeters] = useState(false);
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
        <DropdownMenuTrigger render={<Button className='h-8 w-8 p-0' variant='ghost' />}>
          <span className='sr-only'>Open menu</span>
          <MoreHorizontal className='h-4 w-4' />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end'>
          <DropdownMenuGroup>
            <DropdownMenuLabel>Actions</DropdownMenuLabel>
            <DropdownMenuItem onClick={handleCopyName}>Copy Name</DropdownMenuItem>
            <ResourceManagementMenuItem
              disabled={managementActionsDisabled}
              label='Update'
              tooltip={managementRestriction ?? 'Update resource'}
              onClick={() =>
                navigate({
                  to: '/$spaceId/consumptions/resources/$resourceId',
                  params: { spaceId: spaceId, resourceId: resourceType.id },
                  search: (previous) => previous,
                })
              }
            />
            <ResourceManagementMenuItem
              disabled={!canManage}
              label='Meters'
              tooltip={canManage ? 'Manage the meters of this resource' : missingPermission}
              onClick={() => setShowMeters(true)}
            />
            <DropdownMenuSeparator />
            <ResourceManagementMenuItem
              disabled={managementActionsDisabled}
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
      <Dialog open={showMeters} onOpenChange={setShowMeters}>
        <ResourceMetersContent resource={resourceType} />
      </Dialog>
    </>
  );
}

function getManagementRestriction(creatorType: CreatorType, canManage: boolean) {
  if (creatorType === CreatorTypes.SYSTEM) {
    return 'System resources are read-only.';
  }

  if (!canManage) {
    return missingPermission;
  }
}

interface ResourceManagementMenuItemProps {
  disabled: boolean;
  label: string;
  onClick: () => void;
  tooltip: string;
  variant?: 'default' | 'destructive';
}

function ResourceManagementMenuItem({ disabled, label, onClick, tooltip, variant }: ResourceManagementMenuItemProps) {
  return (
    <Tooltip>
      <TooltipTrigger render={<div className={disabled ? 'cursor-not-allowed' : undefined} />}>
        <DropdownMenuItem disabled={disabled} variant={variant} onClick={onClick}>
          {label}
        </DropdownMenuItem>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}
