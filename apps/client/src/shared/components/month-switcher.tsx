import { Button } from '@kijk/ui/components/button';
import { ButtonGroup } from '@kijk/ui/components/button-group';
import { Popover, PopoverContent, PopoverTrigger } from '@kijk/ui/components/popover';
import { ToggleGroup, ToggleGroupItem } from '@kijk/ui/components/toggle-group';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { formatMonthYear, shiftMonth } from '@/shared/utils/months';

interface MonthPickerProps {
  /** The selected month (1-12). */
  month: number;
  onChange: (value: { month: number; year: number }) => void;
  year: number;
}

interface Props extends MonthPickerProps {
  /** Accessible name, for forms with several months. */
  label?: string;
}

/** Month navigation: arrows for the neighbouring months, the label opens a picker for any other one. */
export function MonthSwitcher({ label = 'Month', month, onChange, year }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <ButtonGroup aria-label={label}>
      <Button
        aria-label='Previous month'
        size='icon'
        variant='outline'
        onClick={() => onChange(shiftMonth(year, month, -1))}
      >
        <ChevronLeft />
      </Button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger render={<Button className='min-w-32' title='Choose a month' variant='outline' />}>
          <span aria-live='polite'>{formatMonthYear(year, month)}</span>
        </PopoverTrigger>
        <PopoverContent align='center' className='w-64 gap-2 p-2'>
          <MonthPicker
            month={month}
            year={year}
            onChange={(value) => {
              setOpen(false);
              onChange(value);
            }}
          />
        </PopoverContent>
      </Popover>
      <Button
        aria-label='Next month'
        size='icon'
        variant='outline'
        onClick={() => onChange(shiftMonth(year, month, 1))}
      >
        <ChevronRight />
      </Button>
    </ButtonGroup>
  );
}

const monthFormatter = new Intl.DateTimeFormat(undefined, { month: 'short' });
const months = Array.from({ length: 12 }, (_, index) => ({
  label: monthFormatter.format(new Date(2000, index)),
  value: index + 1,
}));

/** Months of one year; mounted per opening, so it always starts with the selected year. */
function MonthPicker({ month, onChange, year }: MonthPickerProps) {
  const [yearOffset, setYearOffset] = useState(0);
  const shownYear = year + yearOffset;

  function selectCurrentMonth() {
    const today = new Date();
    onChange({ month: today.getMonth() + 1, year: today.getFullYear() });
  }

  return (
    <>
      <div className='flex items-center justify-between'>
        <Button aria-label='Previous year' size='icon-sm' variant='ghost' onClick={() => setYearOffset(yearOffset - 1)}>
          <ChevronLeft />
        </Button>
        <span aria-live='polite' className='text-sm font-medium tabular-nums'>
          {shownYear}
        </span>
        <Button aria-label='Next year' size='icon-sm' variant='ghost' onClick={() => setYearOffset(yearOffset + 1)}>
          <ChevronRight />
        </Button>
      </div>
      <ToggleGroup
        aria-label={`Months of ${shownYear}`}
        className='grid w-full grid-cols-3'
        spacing={1}
        value={shownYear === year ? [String(month)] : []}
        // Pressing the selected month again clears the value; the month stays selected then.
        onValueChange={([value]) => onChange({ month: Number(value ?? month), year: shownYear })}
      >
        {months.map((item) => (
          <ToggleGroupItem key={item.value} value={String(item.value)}>
            {item.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Button className='w-full' size='sm' variant='ghost' onClick={selectCurrentMonth}>
        Current month
      </Button>
    </>
  );
}
