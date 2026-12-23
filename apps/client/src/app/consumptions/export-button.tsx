import * as consumptionsOptions from '@kijk/api/consumptions/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { useMutation } from '@tanstack/react-query';
import { DownloadIcon, LoaderCircleIcon } from 'lucide-react';
import { toast } from 'sonner';

import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { saveDownload } from '@/shared/utils/download';

interface Props {
  consumptionId: string;
}

/** Downloads a single consumption as CSV. */
export function ConsumptionExportButton({ consumptionId }: Props) {
  const spaceId = useSpaceId();
  const canExport = useSpacePermission(SpacePermissions.consumptions.export);
  const exportMutation = useMutation({
    ...consumptionsOptions.exportMutationOptions(spaceId),
    onError: (error) => toast.error('Export failed', { description: error.message }),
    onSuccess: saveDownload,
  });

  return (
    <Button
      aria-label='Export consumption'
      disabled={!canExport || exportMutation.isPending}
      size='icon'
      title={canExport ? undefined : 'Your role in this space does not allow exporting consumptions'}
      variant='outline'
      onClick={() => exportMutation.mutate({ consumptionId })}
    >
      {exportMutation.isPending ? (
        <LoaderCircleIcon className='size-4 animate-spin' />
      ) : (
        <DownloadIcon className='size-4' />
      )}
    </Button>
  );
}
