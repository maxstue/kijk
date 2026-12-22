import { Label } from '@kijk/ui/components/label';
import { RadioGroupItem } from '@kijk/ui/components/radio-group';
import { cn } from 'cn';
import { useId, type ComponentProps, type ReactNode } from 'react';

interface Props extends Omit<ComponentProps<typeof Label>, 'title'> {
  title: string;
  value: string;
  description?: string;
  icon?: ReactNode;
}

/**
 * Selectable card of a radio group. The whole card shows the keyboard focus. With an icon, the card is compact in
 * narrow containers. Children are a visual preview.
 */
export function OptionCard({ title, value, description, icon, className, children, ...props }: Props) {
  const descriptionId = useId();
  const compact = Boolean(icon);

  return (
    <Label
      className={cn(
        'bg-background text-foreground border-border has-data-checked:border-primary has-data-checked:ring-primary has-focus-visible:outline-foreground relative cursor-pointer flex-col items-stretch gap-3 rounded-lg border p-4 font-sans leading-normal has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-data-checked:ring-1',
        compact && 'p-3 @md:p-4',
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          'font-heading flex gap-2 text-base font-semibold',
          compact && 'flex-col text-sm @md:flex-row @md:items-center @md:text-base',
        )}
      >
        {icon}
        {title}
      </span>
      <span className={cn('absolute top-5 right-4 flex', compact && 'top-3 right-3 @md:top-5 @md:right-4')}>
        <RadioGroupItem
          aria-label={title}
          aria-describedby={description ? descriptionId : undefined}
          className='border-muted-foreground'
          value={value}
        />
      </span>
      {description ? (
        <span id={descriptionId} className='text-muted-foreground text-xs font-normal'>
          {description}
        </span>
      ) : undefined}
      {children}
    </Label>
  );
}
