import { Button } from '@kijk/ui/components/button';
import { Label } from '@kijk/ui/components/label';
import { Popover, PopoverContent, PopoverTrigger } from '@kijk/ui/components/popover';
import { ToggleGroup, ToggleGroupItem } from '@kijk/ui/components/toggle-group';
import type { LucideIcon } from 'lucide-react';
import { SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';

interface DisplayMenuProps {
  children: ReactNode;
}

/** One button for how a page shows its data; what it shows belongs into the filter menu. */
export function DisplayMenu({ children }: DisplayMenuProps) {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant='ghost' />}>
        <SlidersHorizontal /> Display
      </PopoverTrigger>
      <PopoverContent align='end' aria-label='Display' className='w-72 gap-3 p-3'>
        {children}
      </PopoverContent>
    </Popover>
  );
}

interface DisplayViewsProps<TValue extends string> {
  label: string;
  options: ReadonlyArray<{ icon: LucideIcon; label: string; value: TValue }>;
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
        <ToggleGroupItem key={option.value} className='flex-1' value={option.value}>
          <option.icon /> {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

interface DisplayOptionProps {
  /** The control of the option. */
  children: ReactNode;
  label: string;
}

/** A labelled option of the display menu. */
export function DisplayOption({ children, label }: DisplayOptionProps) {
  return (
    <Label className='text-muted-foreground min-h-9 justify-between gap-4 font-normal'>
      {label}
      {children}
    </Label>
  );
}
