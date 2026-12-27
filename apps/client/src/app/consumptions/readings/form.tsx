import { zodResolver } from '@hookform/resolvers/zod';
import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as metersOptions from '@kijk/api/meters/options';
import * as resourcesOptions from '@kijk/api/resources/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { useMutation, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { PropsWithChildren } from 'react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { DatePicker } from '@/app/consumptions/date-picker';
import { findReference } from '@/app/consumptions/helpers';
import { createReadingRows } from '@/app/consumptions/readings/helpers';
import { LeaveGuard } from '@/app/consumptions/readings/leave-guard';
import { ReadingRow } from '@/app/consumptions/readings/row';
import type { ReadingsFormSchema } from '@/app/consumptions/readings/schemas';
import { createReadingsSchema } from '@/app/consumptions/readings/schemas';
import { ReferencesError } from '@/app/consumptions/references-error';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { ValueTypes } from '@/shared/types/domain';

interface Props {
  /** Whether a value has the focus at first: the one of `meterId`, or else the first. */
  autoFocus?: boolean;
  initialDate: Date;
  /** Meter the form was opened for. */
  meterId?: string;
  /** Called with the day of the readings after they were saved; its navigation has to ignore the leave guard. */
  onSaved: (date: Date) => void;
  /** Only shows the meters of this resource. */
  resourceId?: string;
}

/**
 * Form to enter the readings or consumed amounts of all meters, or those of one resource, at once; meters without a
 * value are skipped.
 */
export function ReadingsForm({ autoFocus, initialDate, meterId, onSaved, resourceId }: Props) {
  const spaceId = useSpaceId();
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  // The day the entered values are compared for; without a valid date, the last one stays.
  const [date, setDate] = useState(initialDate);
  // Not suspending, so the entered values stay visible while another day loads.
  const {
    data: references,
    isError,
    isPending: isLoading,
    isPlaceholderData,
    refetch,
  } = useQuery(consumptionsOptions.referencesQueryOptions(spaceId, date));
  const { data: meters } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const { data: resources } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  const { isPending, mutate } = useMutation(consumptionsOptions.recordReadingsMutationOptions(spaceId));

  // Fixed while the form is open, because the form values refer to the rows by position.
  const [rows] = useState(() =>
    createReadingRows(
      meters,
      resources.items.filter((item) => !resourceId || item.id === resourceId),
    ),
  );
  const focusedIndex = Math.max(meterId ? rows.findIndex(({ meter }) => meter?.id === meterId) : 0, 0);
  const indexedRows = rows.map((row, index) => ({ index, row }));
  const rooms = [
    ...Map.groupBy(
      indexedRows.filter(({ row }) => row.meter),
      ({ row }) => row.meter?.room ?? '',
    ),
  ];
  const unusedRows = indexedRows.filter(({ row }) => !row.meter);
  const [showUnused, setShowUnused] = useState(rooms.length === 0);

  const form = useForm<ReadingsFormSchema>({
    defaultValues: {
      date: initialDate,
      readings: rows.map(({ meter, resource }) => ({
        resourceId: resource.id,
        meterId: meter?.id,
        value: undefined,
        valueType: findReference(references, meter?.id)?.latestValueType ?? ValueTypes.ABSOLUTE,
        replaced: false,
        finalReading: undefined,
        initialReading: 0,
      })),
    },
    mode: 'onTouched',
    resolver: zodResolver(createReadingsSchema(references)),
  });
  const readings = useWatch({ control: form.control, name: 'readings' });
  const enteredCount = readings.filter((reading) => reading.value !== undefined).length;

  function onSubmit({ date, readings }: ReadingsFormSchema) {
    const entered = readings.flatMap(
      ({ description, finalReading, initialReading, meterId, replaced, resourceId, value, valueType }) =>
        value === undefined
          ? []
          : {
              resourceId,
              meterId,
              value,
              valueType,
              replacement:
                replaced && finalReading !== undefined && initialReading !== undefined
                  ? { finalReading, initialReading }
                  : null,
              description,
            },
    );
    mutate(
      { date, readings: entered },
      {
        onError: (error) => toast.error(error.name, { description: error.message }),
        onSuccess: () => {
          toast.success(entered.length === 1 ? '1 entry saved' : `${entered.length} entries saved`);
          onSaved(date);
        },
      },
    );
  }

  if (rows.length === 0) {
    return (
      <p className='text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm'>
        There is nothing to record yet. Add a <ResourcesLink>resource</ResourcesLink> first.
      </p>
    );
  }

  return (
    <Form {...form}>
      <LeaveGuard enabled={enteredCount > 0} />
      <form className='space-y-6' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          control={form.control}
          name='date'
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>Date</FormLabel>
              <FormControl>
                <DatePicker
                  date={field.value}
                  setDate={(nextDate) => {
                    field.onChange(nextDate);
                    setDate((current) => nextDate ?? current);
                    // The previous readings depend on the date.
                    form.clearErrors('readings');
                  }}
                />
              </FormControl>
              {fieldState.error ? <FormMessage /> : null}
            </FormItem>
          )}
        />
        {isError ? <ReferencesError onRetry={() => void refetch()} /> : null}
        {rooms.map(([room, roomRows]) => (
          <ReadingSection key={room} title={room || (rooms.length > 1 ? 'Without a room' : 'Meters')}>
            {roomRows.map(({ index, row }) => (
              <ReadingRow
                key={row.meter?.id}
                autoFocus={autoFocus && index === focusedIndex}
                index={index}
                references={references}
                row={row}
              />
            ))}
          </ReadingSection>
        ))}
        {unusedRows.length > 0 && showUnused ? (
          <ReadingSection title='Not recorded yet'>
            {unusedRows.map(({ index, row }) => (
              <ReadingRow
                key={row.resource.id}
                autoFocus={autoFocus && index === focusedIndex}
                index={index}
                references={references}
                row={row}
              />
            ))}
          </ReadingSection>
        ) : null}
        {unusedRows.length > 0 && !showUnused ? (
          <Button type='button' variant='outline' onClick={() => setShowUnused(true)}>
            Show {unusedRows.length} more {unusedRows.length === 1 ? 'resource' : 'resources'}
          </Button>
        ) : null}
        <p className='text-muted-foreground text-sm'>
          Is a meter missing? Add it under <ResourcesLink>Resources</ResourcesLink>.
        </p>
        <Button
          className='max-sm:w-full'
          disabled={!canRecord || isPending || isLoading || isPlaceholderData || enteredCount === 0}
          title={canRecord ? undefined : 'Your role in this space does not allow recording consumptions'}
          type='submit'
        >
          {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : null}
          {enteredCount > 1 ? `Save ${enteredCount} entries` : 'Save entry'}
        </Button>
      </form>
    </Form>
  );
}

interface ReadingSectionProps extends Required<PropsWithChildren> {
  title: string;
}

function ReadingSection({ children, title }: ReadingSectionProps) {
  return (
    <section aria-label={title} className='space-y-2'>
      <h3 className='text-sm font-medium'>{title}</h3>
      <div className='divide-y rounded-lg border'>{children}</div>
    </section>
  );
}

interface ResourcesLinkProps extends Required<PropsWithChildren> {}

function ResourcesLink({ children }: ResourcesLinkProps) {
  const spaceId = useSpaceId();
  return (
    <Link className='underline underline-offset-4' params={{ spaceId }} to='/$spaceId/consumptions/resources'>
      {children}
    </Link>
  );
}
