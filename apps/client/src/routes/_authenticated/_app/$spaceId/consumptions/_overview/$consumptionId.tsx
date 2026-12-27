import * as consumptionsOptions from '@kijk/api/consumptions/options';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';

import { LimitWarning } from '@/app/consumptions/limit-warning';
import { ConsumptionUpdateForm } from '@/app/consumptions/update-form';
import { useSpaceId } from '@/shared/hooks/use-active-space';

/** `/consumptions/$consumptionId`: edit dialog of a consumption. */
export const Route = createFileRoute('/_authenticated/_app/$spaceId/consumptions/_overview/$consumptionId')({
  component: ConsumptionEditDialog,
});

function ConsumptionEditDialog() {
  const spaceId = useSpaceId();
  const navigate = Route.useNavigate();
  const closeDialog = () =>
    navigate({
      params: { spaceId: spaceId },
      replace: true,
      to: '/$spaceId/consumptions',
      search: (previous) => previous,
    });

  return (
    <Dialog open onOpenChange={(open) => !open && closeDialog()}>
      <DialogContent>
        <ConsumptionEditContent onClose={closeDialog} />
      </DialogContent>
    </Dialog>
  );
}

interface ConsumptionEditContentProps {
  onClose: () => void;
}

function ConsumptionEditContent({ onClose }: ConsumptionEditContentProps) {
  const spaceId = useSpaceId();
  const { consumptionId } = Route.useParams();
  const { data: consumption } = useSuspenseQuery(consumptionsOptions.detailsQueryOptions(spaceId, consumptionId));
  return (
    <>
      <DialogHeader>
        <DialogTitle className='flex items-center gap-2'>
          Edit {consumption.resource.name} consumption
          <LimitWarning meter={consumption.meter} resourceId={consumption.resource.id} />
        </DialogTitle>
        <DialogDescription>Later entries of the meter are recalculated.</DialogDescription>
      </DialogHeader>
      <ConsumptionUpdateForm initialData={consumption} onClose={onClose} />
    </>
  );
}
