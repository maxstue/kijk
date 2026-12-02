import { zodResolver } from '@hookform/resolvers/zod';
import * as spacesOptions from '@kijk/api/spaces/options';
import { SpacePermissions, hasSpacePermission } from '@kijk/api/spaces/permissions';
import { AlertDialog } from '@kijk/ui/components/alert-dialog';
import { Button } from '@kijk/ui/components/button';
import { Card, CardContent } from '@kijk/ui/components/card';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { Separator } from '@kijk/ui/components/separator';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { Form } from '@/shared/components/form';
import { PageHeader, PageHeaderContent, PageHeaderTitle, PageHeaderDescription } from '@/shared/components/page-header';
import { SpaceDetailsFields } from '@/shared/components/space-details-fields';
import { spaceDetailsSchema } from '@/shared/lib/space-details';
import type { SpaceDetailsFormValues } from '@/shared/lib/space-details';

import { SpaceBackLink } from './back-link';
import { useSpaceSettings } from './context';
import { SpaceDeleteContent } from './delete-content';
import { LeaveSpace } from './leave-space';

/** General space settings: editable details and deletion, depending on the user's permissions. */
export function SpaceGeneral() {
  const { space } = useSpaceSettings();
  const canConfigure = hasSpacePermission(space, SpacePermissions.space.configure);
  // A personal space is created automatically and stays as long as the account exists.
  const canDelete = !space.isPersonal && hasSpacePermission(space, SpacePermissions.space.delete);
  const router = useRouter();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const updateMutation = useMutation(spacesOptions.updateMutationOptions());

  const form = useForm<SpaceDetailsFormValues>({
    defaultValues: {
      description: space.description ?? '',
      name: space.name,
    },
    resolver: zodResolver(spaceDetailsSchema),
    values: {
      description: space.description ?? '',
      name: space.name,
    },
  });

  function onSubmit(values: SpaceDetailsFormValues) {
    updateMutation.mutate(
      {
        data: {
          description: values.description.trim() || null,
          name: values.name.trim(),
        },
        id: space.id,
      },
      {
        onError: (error) => toast.error(error.message),
        onSuccess: () => {
          void (async () => {
            await router.invalidate();
            toast.success('Space updated');
          })().catch((error: unknown) =>
            toast.error(error instanceof Error ? error.message : 'Could not refresh space settings'),
          );
        },
      },
    );
  }

  return (
    <div className='mx-auto w-full max-w-4xl space-y-6'>
      <SpaceBackLink />
      <PageHeader>
        <PageHeaderContent>
          <PageHeaderTitle>General</PageHeaderTitle>
          <PageHeaderDescription>{<> Basic information about {space.name}. </>}</PageHeaderDescription>
        </PageHeaderContent>
      </PageHeader>

      {canConfigure ? (
        <Form {...form}>
          <form className='space-y-6' noValidate onSubmit={form.handleSubmit(onSubmit)}>
            <SpaceDetailsFields control={form.control} />
            <Button disabled={updateMutation.isPending || !form.formState.isDirty} type='submit'>
              {updateMutation.isPending ? <SpinnerIcon className='size-5 animate-spin' /> : 'Save changes'}
            </Button>
          </form>
        </Form>
      ) : (
        <Card>
          <CardContent className='space-y-5'>
            <div>
              <div className='text-muted-foreground text-sm'>Name</div>
              <div className='font-medium'>{space.name}</div>
            </div>
            <Separator />
            <div>
              <div className='text-muted-foreground text-sm'>Description</div>
              <div>{space.description || 'No description added.'}</div>
            </div>
            <p className='text-muted-foreground text-sm'>
              Your role in this space does not allow editing these details.
            </p>
          </CardContent>
        </Card>
      )}

      {!space.isPersonal && (
        <>
          <Separator />
          <LeaveSpace />
          {canDelete && (
            <section className='border-destructive/50 space-y-4 rounded-lg border p-5'>
              <div className='space-y-1'>
                <h3 className='text-destructive font-medium'>Delete space</h3>
                <p className='text-muted-foreground text-sm'>
                  Permanently remove this space and its data. This cannot be undone.
                </p>
              </div>
              <Button variant='destructive' onClick={() => setShowDeleteDialog(true)}>
                Delete space
              </Button>
              <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                <SpaceDeleteContent onClose={() => setShowDeleteDialog(false)} />
              </AlertDialog>
            </section>
          )}
        </>
      )}
    </div>
  );
}
