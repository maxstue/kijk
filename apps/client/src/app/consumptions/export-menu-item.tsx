import * as consumptionsOptions from '@kijk/api/consumptions/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { DropdownMenuItem } from '@kijk/ui/components/dropdown-menu';
import { useMutation } from '@tanstack/react-query';
import { DownloadIcon, LoaderCircleIcon } from 'lucide-react';
import { toast } from 'sonner';

import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { saveDownload } from '@/shared/utils/download';
import type { Months } from '@/shared/utils/months';

interface Props {
  month: Months;
  year: number;
}

/** Downloads the consumptions of a month as CSV. */
export function ConsumptionExportMenuItem({ month, year }: Props) {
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
      onClick={() => exportMutation.mutate({ month, year })}
    >
      {exportMutation.isPending ? <LoaderCircleIcon className='animate-spin' /> : <DownloadIcon />}
      Export month as CSV
    </DropdownMenuItem>
  );
}
