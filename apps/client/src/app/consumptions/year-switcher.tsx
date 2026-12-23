import * as consumptionsOptions from '@kijk/api/consumptions/options';
import { Button } from '@kijk/ui/components/button';
import { ButtonGroup } from '@kijk/ui/components/button-group';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { useSpaceId } from '@/shared/hooks/use-active-space';

const Route = getRouteApi('/_authenticated/_app/$spaceId/consumptions/_overview');

/** Year navigation that updates the `year` search param; the label lists the years with entries. */
export function ConsumptionYearSwitcher() {
  const spaceId = useSpaceId();
  const { year } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [currentYear] = useState(() => new Date().getFullYear());
  const { data } = useSuspenseQuery(consumptionsOptions.yearsQueryOptions(spaceId));
  const years = [...new Set([...data.years.map(Number), currentYear, year])].sort((left, right) => right - left);

  const selectYear = (nextYear: number) => void navigate({ search: (previous) => ({ ...previous, year: nextYear }) });

  return (
    <ButtonGroup aria-label='Year'>
      <Button aria-label='Previous year' size='icon' variant='outline' onClick={() => selectYear(year - 1)}>
        <ChevronLeft />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button className='min-w-32' title='Choose a year' variant='outline' />}>
          <span aria-live='polite'>{year}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='center'>
          <DropdownMenuRadioGroup value={year} onValueChange={selectYear}>
            {years.map((item) => (
              <DropdownMenuRadioItem key={item} closeOnClick value={item}>
                {item}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button aria-label='Next year' size='icon' variant='outline' onClick={() => selectYear(year + 1)}>
        <ChevronRight />
      </Button>
    </ButtonGroup>
  );
}
