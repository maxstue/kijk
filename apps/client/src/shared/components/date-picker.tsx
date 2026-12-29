import { Button } from '@kijk/ui/components/button';
import { Calendar } from '@kijk/ui/components/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@kijk/ui/components/popover';
import { cn } from 'cn';
import { Calendar as CalendarIcon } from 'lucide-react';

import { toDay } from '@/shared/utils/days';
import { formatCalendarDate } from '@/shared/utils/format';

interface Props {
  className?: string;
  date?: Date;
  setDate: (date?: Date) => void;
}

/** Button that opens a calendar popover to pick a date. */
export function DatePicker({ className, date, setDate }: Props) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            className={cn('w-70 justify-start text-left font-normal', !date && 'text-muted-foreground', className)}
            variant='outline'
          />
        }
      >
        <CalendarIcon className='mr-2 h-4 w-4' />
        {date ? formatCalendarDate(toDay(date)) : <span>Pick a date</span>}
      </PopoverTrigger>
      <PopoverContent className='w-auto p-0'>
        <Calendar defaultMonth={date} mode='single' selected={date} onSelect={setDate} />
      </PopoverContent>
    </Popover>
  );
}
