import { zodResolver } from '@hookform/resolvers/zod';
import * as categoriesOptions from '@kijk/api/categories/options';
import type { Category } from '@kijk/api/categories/types';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { ColorField, KindField, NameField } from '@/app/categories/form-fields';
import type { UpdateCategoryValues } from '@/app/categories/schemas';
import { updateCategorySchema } from '@/app/categories/schemas';
import { Form } from '@/shared/components/form';
import { SubmitButton } from '@/shared/components/submit-button';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  category: Category;
  onClose: () => void;
}

/** Form to change a custom category; it belongs into a dialog. */
export function CategoryUpdateForm({ category, onClose }: Props) {
  const { isPending, mutate } = useMutation(categoriesOptions.updateMutationOptions(useSpaceId()));
  const form = useForm<UpdateCategoryValues>({
    defaultValues: { color: category.color, kind: category.kind, name: category.name },
    resolver: zodResolver(updateCategorySchema),
  });

  function onSubmit(values: UpdateCategoryValues) {
    mutate(
      { data: { ...values, icon: category.icon }, id: category.id },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Category updated');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='flex flex-col gap-4' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <NameField />
        <KindField />
        <ColorField />
        <SubmitButton className='mt-6' disabled={!form.formState.isDirty} isPending={isPending} label='Update' />
      </form>
    </Form>
  );
}
