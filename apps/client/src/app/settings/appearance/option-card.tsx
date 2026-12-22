import { Label } from '@kijk/ui/components/label';
import { RadioGroupItem } from '@kijk/ui/components/radio-group';
import { cn } from 'cn';
import type { ComponentProps, ReactNode } from 'react';

interface Props extends Omit<ComponentProps<typeof Label>, 'title'> {
  title: string;
  value: string;
  icon?: ReactNode;
}

/** Selectable card of a radio group, with an optional icon next to the title and a preview as children. */
export function OptionCard({ title, value, icon, className, children, ...props }: Props) {
  return (
    <Label
      className={cn(
        'bg-background text-foreground border-border has-data-checked:border-primary has-data-checked:ring-primary cursor-pointer flex-col items-stretch gap-3 rounded-lg border p-4 font-sans leading-normal has-data-checked:ring-1',
        className,
      )}
      {...props}
    >
      <span className='flex items-center justify-between gap-2'>
        <span className='font-heading flex items-center gap-2 text-base font-semibold'>
          {icon}
          {title}
        </span>
        <RadioGroupItem aria-label={title} value={value} />
      </span>
      {children}
    </Label>
  );
}
