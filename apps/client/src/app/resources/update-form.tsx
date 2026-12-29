import { zodResolver } from '@hookform/resolvers/zod';
import * as resourcesOptions from '@kijk/api/resources/options';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import {
  ResourceColorField,
  ResourceIconField,
  ResourceNameField,
  ResourceUnitField,
} from '@/app/resources/form-fields';
import type { UpdateResourceValues } from '@/app/resources/schemas';
import { updateResourceSchema } from '@/app/resources/schemas';
import { Form, FormField } from '@/shared/components/form';
import { SubmitButton } from '@/shared/components/submit-button';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Resource } from '@/shared/types/domain';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  initialData: Resource;
  onClose: () => void;
}

const handleSubmitError = () => toast.error('Resource could not be updated');

/** Form to edit a custom resource, prefilled with `initialData`. */
export function ResourceTypeUpdateForm({ initialData, onClose }: Props) {
  const spaceId = useSpaceId();
  const { isPending, mutate } = useMutation(resourcesOptions.updateMutationOptions(spaceId));

  const form = useForm({
    defaultValues: {
      color: initialData.color,
      icon: initialData.icon,
      name: initialData.name,
      unitId: initialData.unitId,
    },
    resolver: zodResolver(updateResourceSchema),
  });

  function onSubmit(data: UpdateResourceValues) {
    mutate(
      { id: initialData.id, resource: data },
      {
        onError: showErrorToast,
        onSuccess() {
          toast.success('Successfully updated');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='flex flex-col gap-4' onSubmit={form.handleSubmit(onSubmit, handleSubmitError)} noValidate>
        <FormField control={form.control} name='name' render={(props) => <ResourceNameField {...props} />} />
        <FormField control={form.control} name='unitId' render={(props) => <ResourceUnitField {...props} />} />
        <FormField control={form.control} name='color' render={(props) => <ResourceColorField {...props} />} />
        <FormField control={form.control} name='icon' render={(props) => <ResourceIconField {...props} />} />
        <SubmitButton className='mt-6' disabled={!form.formState.isDirty} isPending={isPending} label='Update' />
      </form>
    </Form>
  );
}
