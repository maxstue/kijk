import { Button } from '@kijk/ui/components/button';
import { ButtonGroup } from '@kijk/ui/components/button-group';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@kijk/ui/components/command';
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
import { useRef, useState } from 'react';

/** Longer lists of options get a search field. */
const maxOptionsWithoutSearch = 8;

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

/** One button for all filters of a page; each active filter is a chip in the row below, which changes or removes it. */
export function FilterMenu({ filters }: Props) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  if (filters.length === 0) {
    return null;
  }

  return (
    <>
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger render={<Button ref={buttonRef} variant='ghost' />}>
          <ListFilterIcon /> <span className='max-md:sr-only'>Filter</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {filters.map((filter) => (
            <DropdownMenuSub key={filter.label}>
              <DropdownMenuSubTrigger>
                <filter.icon className='text-muted-foreground' />
                {filter.label}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <FilterOptions filter={filter} onClose={() => setIsOpen(false)} />
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <div className='order-last flex w-full flex-wrap gap-2 empty:hidden'>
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
      </div>
    </>
  );
}

interface FilterChipProps {
  filter: Filter;
  onRemove: () => void;
}

function FilterChip({ filter, onRemove }: FilterChipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selected = getSelected(filter);
  if (!selected) {
    return null;
  }

  return (
    <ButtonGroup aria-label={`${filter.label} filter`} className='max-w-full'>
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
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
          <FilterOptions filter={filter} onClose={() => setIsOpen(false)} />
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
  // A deleted option still filters, so its chip has to stay removable.
  return options.find((option) => option.value === id) ?? (id ? { label: '1 selected' } : undefined);
}

interface FilterOptionsProps {
  filter: Filter;
  /** Closes the menu after the only possible option is chosen. */
  onClose: () => void;
}

function FilterOptions({ filter, onClose }: FilterOptionsProps) {
  if (filter.options.length > maxOptionsWithoutSearch) {
    return <SearchableOptions filter={filter} onClose={onClose} />;
  }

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
    <DropdownMenuRadioGroup value={value ?? null} onValueChange={(next: string) => onChange(next)}>
      {options.map((option) => (
        <DropdownMenuRadioItem key={option.value} closeOnClick value={option.value}>
          {option.icon}
          {option.label}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

function SearchableOptions({ filter, onClose }: FilterOptionsProps) {
  const selected = filter.multiple ? filter.value : [filter.value];

  function select(id: string) {
    if (filter.multiple) {
      filter.onChange(filter.value.includes(id) ? filter.value.filter((item) => item !== id) : [...filter.value, id]);
      return;
    }
    filter.onChange(id);
    onClose();
  }

  return (
    <Command
      className='p-0'
      filter={(_, search, labels = []) =>
        Number(labels.some((label) => label.toLowerCase().includes(search.trim().toLowerCase())))
      }
      label={filter.label}
      onKeyDown={(event) => {
        // The menu would take typed letters and arrows for its own navigation.
        if (event.key !== 'Escape') {
          event.stopPropagation();
        }
      }}
    >
      <CommandInput autoFocus placeholder='Search…' />
      <CommandList className='p-1'>
        <CommandEmpty>No matches</CommandEmpty>
        {filter.options.map(({ icon, label, value }) => (
          <CommandItem
            key={value}
            aria-checked={selected.includes(value)}
            data-checked={selected.includes(value)}
            keywords={[label]}
            value={value}
            onSelect={select}
          >
            {icon}
            <span className='truncate'>{label}</span>
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  );
}
