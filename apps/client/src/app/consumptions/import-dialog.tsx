import * as consumptionsOptions from '@kijk/api/consumptions/options';
import type { ConsumptionImportResult } from '@kijk/api/consumptions/types';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { AlertDescription, AlertTitle } from '@kijk/ui/components/alert';
import { Button } from '@kijk/ui/components/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@kijk/ui/components/dialog';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { useMutation } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  CsvFileField,
  CsvFileFieldDescription,
  CsvFileFieldInput,
  CsvFileFieldLabel,
} from '@/shared/components/csv-file-field';
import { CsvRowErrors, CsvRowErrorsList } from '@/shared/components/csv-row-errors';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { showErrorToast } from '@/shared/utils/error-toast';

import { ConsumptionImportTemplateButton } from './import-template-button';
import { notifyReachedLimits } from './reached-limits';

const maxFileBytes = 1024 * 1024;

interface Props {
  onClose: () => void;
  open: boolean;
}

function notifyImported(result: ConsumptionImportResult) {
  const imported = Number(result.importedCount);
  const skipped = Number(result.skippedCount);
  const description = skipped > 0 ? `${skipped} rows already existed and were skipped.` : undefined;
  toast.success(imported > 0 ? `${imported} consumptions imported` : 'No new consumptions', { description });
  notifyReachedLimits(result.reachedLimits);
}

/**
 * Imports consumptions from a CSV file. The file is imported completely or not at all; rows that already exist are
 * skipped, so the same file can be uploaded again after fixing it.
 */
export function ConsumptionImportDialog({ onClose, open }: Props) {
  const spaceId = useSpaceId();
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const [file, setFile] = useState<File>();
  // Owned here and not by the dialog content, so a running import still reports its result after closing.
  const importMutation = useMutation(consumptionsOptions.importMutationOptions(spaceId));
  const rejected = importMutation.data && Number(importMutation.data.errorCount) > 0 ? importMutation.data : undefined;

  const handleClose = () => {
    onClose();
    // Resetting a running mutation would drop its result toast.
    if (!importMutation.isPending) {
      setFile(undefined);
      importMutation.reset();
    }
  };

  const handleFileChange = (nextFile: File | undefined) => {
    setFile(nextFile);
    // The input is disabled while importing; never detach a running import from its pending state.
    if (!importMutation.isPending) {
      importMutation.reset();
    }
  };

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) {
      return;
    }
    importMutation.mutate(file, {
      onError: showErrorToast,
      onSuccess: (result) => {
        if (Number(result.errorCount) > 0) {
          return;
        }
        notifyImported(result);
        handleClose();
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import consumptions</DialogTitle>
          <DialogDescription>
            Rows that already exist are skipped, so you can upload the same file again.
          </DialogDescription>
        </DialogHeader>
        <form className='grid gap-4' onSubmit={handleSubmit}>
          {/* The errors take the place of the hints, so the dialog does not outgrow the screen. */}
          {!rejected && (
            <ul className='text-muted-foreground list-disc space-y-1 pl-4 text-sm'>
              <li>Start with the template and replace its example rows with your readings, one row per reading.</li>
              <li>Dates as 2026-01-31 and values without thousands separators.</li>
              <li>
                Several meters for a resource? Name them in <code>Meter</code> and <code>Room</code>. They must exist
                under Resources first.
              </li>
              <li>
                Meter readings are <code>Absolute</code>, consumed amounts <code>Relative</code>. Mark the first reading
                of a new meter with <code>true</code> in <code>StartsNewMeterSegment</code>.
              </li>
              <li>Nothing is imported while a row is invalid.</li>
            </ul>
          )}
          <CsvFileField maxBytes={maxFileBytes} onFileChange={handleFileChange}>
            <CsvFileFieldLabel>CSV file</CsvFileFieldLabel>
            <CsvFileFieldDescription>
              The template contains the exact names of the resources and meters of this space.{' '}
              <ConsumptionImportTemplateButton />
            </CsvFileFieldDescription>
            <CsvFileFieldInput disabled={importMutation.isPending} />
          </CsvFileField>
          {rejected && (
            <CsvRowErrors variant='destructive'>
              <AlertTitle>{rejected.errorCount} rows could not be imported, so nothing was saved</AlertTitle>
              <AlertDescription>
                <p>Fix the rows and upload the file again.</p>
                <CsvRowErrorsList open rows={rejected.errorSamples} total={Number(rejected.errorCount)} />
              </AlertDescription>
            </CsvRowErrors>
          )}
          <DialogFooter>
            <DialogClose render={<Button type='button' variant='outline' />}>Cancel</DialogClose>
            <Button disabled={!canRecord || !file || importMutation.isPending} type='submit'>
              {importMutation.isPending ? <SpinnerIcon className='size-5 animate-spin' /> : <Upload />}
              {importMutation.isPending ? 'Importing…' : 'Import'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
