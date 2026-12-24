import { Button } from '@kijk/ui/components/button';
import { Calendar } from '@kijk/ui/components/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@kijk/ui/components/popover';
import { cn } from 'cn';
import { format } from 'date-fns';
import { Calendar as CalendarIcon } from 'lucide-react';

import { formatCalendarDate } from '@/shared/utils/format';

interface Props {
  date?: Date;
  setDate: (date?: Date) => void;
}

/** Button that opens a calendar popover to pick a date. */
export function DatePicker(props: Props) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            className={cn('w-70 justify-start text-left font-normal', !props.date && 'text-muted-foreground')}
            variant='outline'
          />
        }
      >
        <CalendarIcon className='mr-2 h-4 w-4' />
        {props.date ? formatCalendarDate(format(props.date, 'yyyy-MM-dd')) : <span>Pick a date</span>}
      </PopoverTrigger>
      <PopoverContent className='w-auto p-0'>
        <Calendar defaultMonth={props.date} mode='single' selected={props.date} onSelect={props.setDate} />
      </PopoverContent>
    </Popover>
  );
}
