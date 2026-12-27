import { Button } from '@kijk/ui/components/button';
import { ButtonGroup } from '@kijk/ui/components/button-group';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import type { LucideIcon } from 'lucide-react';
import { ListFilterIcon, XIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useRef } from 'react';

interface FilterOption {
  icon?: ReactNode;
  label: string;
  value: string;
}

/** A property to filter by, with at most one chosen option. */
export interface Filter {
  icon: LucideIcon;
  label: string;
  options: FilterOption[];
  value?: string;
  onChange: (value: string | undefined) => void;
}

interface Props {
  filters: Filter[];
}

/** One button for all filters of a page; each active filter follows as a chip that changes or removes it. */
export function FilterMenu({ filters }: Props) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  if (filters.length === 0) {
    return null;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button ref={buttonRef} variant='ghost' />}>
          <ListFilterIcon /> Filter
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {filters.map((filter) => (
            <DropdownMenuSub key={filter.label}>
              <DropdownMenuSubTrigger>
                <filter.icon className='text-muted-foreground' />
                {filter.label}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <FilterOptions filter={filter} />
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {filters.map((filter) => (
        <FilterChip
          key={filter.label}
          filter={filter}
          onRemove={() => {
            filter.onChange(undefined);
            // The chip disappears together with its focused button.
            buttonRef.current?.focus();
          }}
        />
      ))}
    </>
  );
}

interface FilterChipProps {
  filter: Filter;
  onRemove: () => void;
}

function FilterChip({ filter, onRemove }: FilterChipProps) {
  const selected = filter.options.find(({ value }) => value === filter.value);
  if (!selected) {
    return null;
  }

  return (
    <ButtonGroup aria-label={`${filter.label} filter`} className='max-w-full'>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={`Change ${filter.label} filter: ${selected.label}`}
              className='min-w-0 shrink font-normal'
              variant='outline'
            />
          }
        >
          <filter.icon className='text-muted-foreground' />
          <span className='text-muted-foreground'>{filter.label}</span>
          {selected.icon}
          <span className='truncate font-medium'>{selected.label}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <FilterOptions filter={filter} />
        </DropdownMenuContent>
      </DropdownMenu>
      <Button aria-label={`Remove ${filter.label} filter`} size='icon' variant='outline' onClick={onRemove}>
        <XIcon className='text-muted-foreground' />
      </Button>
    </ButtonGroup>
  );
}

interface FilterOptionsProps {
  filter: Filter;
}

function FilterOptions({ filter: { onChange, options, value } }: FilterOptionsProps) {
  return (
    <DropdownMenuRadioGroup value={value ?? null} onValueChange={onChange}>
      {options.map((option) => (
        <DropdownMenuRadioItem key={option.value} closeOnClick value={option.value}>
          {option.icon}
          {option.label}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}
