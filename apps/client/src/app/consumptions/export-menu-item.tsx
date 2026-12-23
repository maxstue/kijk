import * as consumptionsOptions from '@kijk/api/consumptions/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { DropdownMenuItem } from '@kijk/ui/components/dropdown-menu';
import { useMutation } from '@tanstack/react-query';
import { DownloadIcon, LoaderCircleIcon } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { toast } from 'sonner';

import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { saveDownload } from '@/shared/utils/download';
import type { Months } from '@/shared/utils/months';

interface Props extends Required<PropsWithChildren> {
  /** The entry or the month to download. */
  target: { consumptionId: string } | { month: Months; year: number };
}

/** Menu item that downloads one or several consumptions as CSV; the children are its label. */
export function ConsumptionExportMenuItem({ children, target }: Props) {
  const spaceId = useSpaceId();
  const canExport = useSpacePermission(SpacePermissions.consumptions.export);
  const exportMutation = useMutation({
    ...consumptionsOptions.exportMutationOptions(spaceId),
    onError: (error) => toast.error('Export failed', { description: error.message }),
    onSuccess: saveDownload,
  });

  return (
    <DropdownMenuItem
      disabled={!canExport || exportMutation.isPending}
      title={canExport ? undefined : 'Your role in this space does not allow exporting consumptions'}
      onClick={() => exportMutation.mutate(target)}
    >
      {exportMutation.isPending ? <LoaderCircleIcon className='animate-spin' /> : <DownloadIcon />}
      {children}
    </DropdownMenuItem>
  );
}
