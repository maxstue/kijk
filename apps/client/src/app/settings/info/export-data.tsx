import * as usersOptions from '@kijk/api/users/options';
import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import { DownloadIcon } from 'lucide-react';
import { toast } from 'sonner';

import { saveDownload } from '@/shared/utils/download';
import { formatDateTime } from '@/shared/utils/format';

/**
 * Exports all data the user can see as a ZIP archive. The archive is created in the background and can be downloaded
 * until it expires.
 */
export function ExportData() {
  const { data: dataExport, isPending, isError, refetch } = useQuery(usersOptions.exportQueryOptions());
  const requestMutation = useMutation(usersOptions.requestExportMutationOptions());
  const downloadMutation = useMutation(usersOptions.downloadExportMutationOptions());
  const isRunning = requestMutation.isPending || usersOptions.isExportOpen(dataExport);
  const isReady = !isRunning && dataExport?.status === 'Ready';

  const request = () =>
    requestMutation.mutate(undefined, {
      onError: (error) => toast.error('The export could not be started', { description: error.message }),
    });

  const download = (exportId: string) =>
    downloadMutation.mutate(exportId, {
      onError: (error) => toast.error('Download failed', { description: error.message }),
      onSuccess: saveDownload,
    });

  return (
    <section className='space-y-4 rounded-lg border p-5'>
      <div className='space-y-1'>
        <h3 className='font-medium'>Export my data</h3>
        <p className='text-muted-foreground text-sm'>
          Creates a ZIP archive with your account, your spaces and everything you can see in them, as CSV files and
          JSON. Private data of other members is not included. The archive is stored encrypted and deleted after 7 days,
          or when you leave a shared space.
        </p>
      </div>
      <p className='text-sm empty:hidden' role='status'>
        {isRunning && 'Your export is being created. You can leave this page and come back later.'}
        {isReady && `Your export is ready. You can download it until ${formatDateTime(dataExport.expiresAt)}.`}
        {!isRunning && dataExport?.status === 'Failed' && 'The export could not be created. Please try again.'}
      </p>
      {isError ? (
        <div className='flex flex-wrap items-center gap-3'>
          <p className='text-destructive text-sm' role='alert'>
            The state of your export could not be loaded.
          </p>
          <Button variant='outline' onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className='flex flex-wrap gap-3'>
          {isReady && (
            <Button disabled={downloadMutation.isPending} onClick={() => download(dataExport.id)}>
              {downloadMutation.isPending ? <SpinnerIcon className='animate-spin' /> : <DownloadIcon />}
              Download
            </Button>
          )}
          <Button disabled={isPending || isRunning} variant='outline' onClick={request}>
            {isRunning && <SpinnerIcon className='animate-spin' />}
            {isReady ? 'Create a new export' : 'Export my data'}
          </Button>
        </div>
      )}
    </section>
  );
}
