import { Button } from '@kijk/ui/components/button';
import { Label } from '@kijk/ui/components/label';
import { Popover, PopoverContent, PopoverTrigger } from '@kijk/ui/components/popover';
import { ToggleGroup, ToggleGroupItem } from '@kijk/ui/components/toggle-group';
import type { LucideIcon } from 'lucide-react';
import { SlidersHorizontal } from 'lucide-react';
import type { PropsWithChildren } from 'react';

interface Props extends Required<PropsWithChildren> {}

/** One button for how a page shows its data; what it shows belongs into the filter menu beside it. */
export function DisplayMenu({ children }: Props) {
  return (
    <Popover>
      <PopoverTrigger render={<Button className='md:ml-auto' variant='ghost' />}>
        <SlidersHorizontal /> <span className='max-md:sr-only'>Display</span>
      </PopoverTrigger>
      <PopoverContent align='end' aria-label='Display' className='w-72 gap-3 p-3'>
        {children}
      </PopoverContent>
    </Popover>
  );
}

interface DisplayView<TValue extends string> {
  icon: LucideIcon;
  label: string;
  value: TValue;
}

interface DisplayViewsProps<TValue extends string> {
  label: string;
  options: ReadonlyArray<DisplayView<TValue>>;
  value: TValue;
  onChange: (value: TValue) => void;
}

/** Switches between the views of a page. */
export function DisplayViews<TValue extends string>({ label, onChange, options, value }: DisplayViewsProps<TValue>) {
  return (
    <ToggleGroup
      aria-label={label}
      className='w-full'
      spacing={0}
      value={[value]}
      variant='outline'
      onValueChange={([next]) => {
        const option = options.find((item) => item.value === next);
        if (option) {
          onChange(option.value);
        }
      }}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          className='text-muted-foreground aria-pressed:text-foreground flex-1'
          value={option.value}
        >
          <option.icon /> {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

interface DisplayOptionProps extends Required<PropsWithChildren> {
  label: string;
}

/** An option of the display menu; its children are the control. */
export function DisplayOption({ children, label }: DisplayOptionProps) {
  return (
    <Label className='min-h-9 justify-between gap-4 font-normal'>
      <span className='text-muted-foreground'>{label}</span>
      {children}
    </Label>
  );
}
