import { Button } from '@kijk/ui/components/button';
import { ButtonGroup } from '@kijk/ui/components/button-group';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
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

interface FilterProperty {
  icon: LucideIcon;
  label: string;
  options: readonly FilterOption[];
}

/** Filters by at most one option. */
interface SingleFilter extends FilterProperty {
  multiple?: false;
  value?: string;
  onChange: (value: string | undefined) => void;
}

/** Filters by any number of options; none means all. */
interface MultipleFilter extends FilterProperty {
  multiple: true;
  value: string[];
  onChange: (value: string[]) => void;
}

/** A property to filter by. */
export type Filter = SingleFilter | MultipleFilter;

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
            if (filter.multiple) {
              filter.onChange([]);
            } else {
              filter.onChange(undefined);
            }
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
  const selected = getSelected(filter);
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

/** What the chip shows: the chosen option, or how many there are. */
function getSelected({ multiple, options, value }: Filter): Pick<FilterOption, 'icon' | 'label'> | undefined {
  if (multiple && value.length > 1) {
    return { label: `${value.length} selected` };
  }
  const id = multiple ? value.at(0) : value;
  // A deleted option of several still filters, so its chip has to stay removable.
  return options.find((option) => option.value === id) ?? (multiple && id ? { label: '1 selected' } : undefined);
}

interface FilterOptionsProps {
  filter: Filter;
}

function FilterOptions({ filter }: FilterOptionsProps) {
  if (filter.multiple) {
    const { onChange, options, value } = filter;
    return options.map((option) => (
      <DropdownMenuCheckboxItem
        key={option.value}
        checked={value.includes(option.value)}
        onCheckedChange={(checked) =>
          onChange(checked ? [...value, option.value] : value.filter((item) => item !== option.value))
        }
      >
        {option.icon}
        {option.label}
      </DropdownMenuCheckboxItem>
    ));
  }

  const { onChange, options, value } = filter;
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
