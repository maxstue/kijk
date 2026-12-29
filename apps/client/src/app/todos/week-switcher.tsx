import { Button } from '@kijk/ui/components/button';
import { ButtonGroup } from '@kijk/ui/components/button-group';
import { Calendar } from '@kijk/ui/components/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@kijk/ui/components/popover';
import { addDays, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { formatDayRange, formatShortDayRange } from '@/app/todos/helpers';
import { toDay } from '@/shared/utils/days';

interface Props {
  days: string[];
  /** Receives any day of the chosen week, or nothing for the current one. */
  onChange: (day?: string) => void;
}

/** Week navigation: arrows for the neighbouring weeks, the label opens a calendar for any other one. */
export function WeekSwitcher({ days, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const monday = parseISO(days[0]);

  function select(date?: Date) {
    setOpen(false);
    onChange(date && toDay(date));
  }

  return (
    <ButtonGroup aria-label='Week'>
      <Button aria-label='Previous week' size='icon' variant='outline' onClick={() => select(addDays(monday, -7))}>
        <ChevronLeft />
      </Button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger render={<Button className='px-3' title='Choose a week' variant='outline' />}>
          <span aria-live='polite'>
            <span className='max-sm:hidden'>{formatDayRange(days[0], days[6])}</span>
            <span className='sm:hidden'>{formatShortDayRange(days[0], days[6])}</span>
          </span>
        </PopoverTrigger>
        <PopoverContent align='center' className='w-auto gap-0 p-0'>
          <Calendar
            defaultMonth={monday}
            mode='single'
            required
            selected={undefined}
            weekStartsOn={1}
            onSelect={select}
          />
          <Button className='m-2 mt-0' size='sm' variant='ghost' onClick={() => select()}>
            Current week
          </Button>
        </PopoverContent>
      </Popover>
      <Button aria-label='Next week' size='icon' variant='outline' onClick={() => select(addDays(monday, 7))}>
        <ChevronRight />
      </Button>
    </ButtonGroup>
  );
}
