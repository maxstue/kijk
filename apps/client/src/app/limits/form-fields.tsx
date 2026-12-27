import * as metersOptions from '@kijk/api/meters/options';
import * as resourcesOptions from '@kijk/api/resources/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { Input } from '@kijk/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@kijk/ui/components/select';
import { Switch } from '@kijk/ui/components/switch';
import { Textarea } from '@kijk/ui/components/textarea';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useFormContext, useWatch } from 'react-hook-form';

import type { LimitFormValues } from '@/app/limits/schemas';
import { periods } from '@/app/limits/schemas';
import { DecimalInput } from '@/shared/components/decimal-input';
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { getRoomKey } from '@/shared/utils/meters';

export function NameField() {
  const { control } = useFormContext<LimitFormValues>();
  return (
    <FormField
      control={control}
      name='name'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Name</FormLabel>
          <FormControl>
            <Input maxLength={100} placeholder='Monthly electricity target' {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

interface ResourceFieldProps {
  disabled: boolean;
}

export function ResourceField({ disabled }: ResourceFieldProps) {
  const form = useFormContext<LimitFormValues>();
  const spaceId = useSpaceId();
  const {
    data: { items: resources },
  } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  return (
    <FormField
      control={form.control}
      name='resourceId'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Resource</FormLabel>
          <Select
            disabled={disabled}
            items={resources.map((resource) => ({ label: `${resource.name} (${resource.unit})`, value: resource.id }))}
            value={field.value}
            onValueChange={(resourceId) => {
              field.onChange(resourceId);
              // The rooms belong to the meters of the previous resource.
              form.setValue('room', '');
            }}
          >
            <FormControl>
              <SelectTrigger>
                <SelectValue placeholder='Select an energy type' />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {resources.map((resource) => (
                <SelectItem key={resource.id} value={resource.id}>
                  {resource.name} ({resource.unit})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** Limits the meters of one room; hidden while the resource has no rooms. */
export function RoomField() {
  const form = useFormContext<LimitFormValues>();
  const spaceId = useSpaceId();
  const { data: meters } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const resourceId = useWatch({ control: form.control, name: 'resourceId' });
  // The saved room stays selectable when its meters have moved.
  const savedRoom = form.formState.defaultValues?.room;
  const allRooms = [savedRoom, ...meters.filter((meter) => meter.resourceId === resourceId).map(({ room }) => room)];
  const rooms = [
    ...new Map(
      allRooms
        .filter((room): room is string => Boolean(room))
        .map((room) => [getRoomKey(room), room] as const)
        .toReversed(),
    ).values(),
  ].toSorted((left, right) => left.localeCompare(right));
  if (rooms.length === 0) {
    return null;
  }

  const options = [{ label: 'All rooms', value: '' }, ...rooms.map((room) => ({ label: room, value: room }))];
  return (
    <FormField
      control={form.control}
      name='room'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Room</FormLabel>
          <Select items={options} value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {options.map(({ label, value }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function LimitField() {
  const form = useFormContext<LimitFormValues>();
  return (
    <FormField
      control={form.control}
      name='limit'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Limit</FormLabel>
          <FormControl>
            <DecimalInput {...field} onValueChange={(value) => field.onChange(value ?? Number.NaN)} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function PeriodField() {
  const form = useFormContext<LimitFormValues>();
  return (
    <FormField
      control={form.control}
      name='period'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Period</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {periods.map((period) => (
                <SelectItem key={period} value={period}>
                  {period}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function DescriptionField() {
  const form = useFormContext<LimitFormValues>();
  return (
    <FormField
      control={form.control}
      name='description'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Description</FormLabel>
          <FormControl>
            <Textarea maxLength={250} placeholder='Optional note about this limit' {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function ActiveField() {
  const form = useFormContext<LimitFormValues>();
  return (
    <FormField
      control={form.control}
      name='active'
      render={({ field }) => (
        <FormItem className='flex items-center justify-between rounded-md border p-3'>
          <div>
            <FormLabel>Active</FormLabel>
            <FormDescription>Include this limit in consumption warnings.</FormDescription>
          </div>
          <FormControl>
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </FormControl>
        </FormItem>
      )}
    />
  );
}

interface SubmitButtonProps {
  isEditing: boolean;
  isPending: boolean;
}

export function SubmitButton({ isEditing, isPending }: SubmitButtonProps) {
  const form = useFormContext<LimitFormValues>();
  const canPlan = useSpacePermission(SpacePermissions.limits.plan);
  const label = isEditing ? 'Update limit' : 'Create limit';

  return (
    <Button
      className='mt-2'
      disabled={!canPlan || isPending || (isEditing && !form.formState.isDirty)}
      title={canPlan ? undefined : 'Your role in this space does not allow planning limits'}
      type='submit'
    >
      {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : label}
    </Button>
  );
}
