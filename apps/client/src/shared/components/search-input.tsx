import { Button } from '@kijk/ui/components/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@kijk/ui/components/input-group';
import { useDebouncer } from '@tanstack/react-pacer/debouncer';
import { cn } from 'cn';
import { SearchIcon, XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import { flushSync } from 'react-dom';

import { maxSearchLength } from '@/shared/lib/list-search';

/** Pause after the last keystroke before a search applies; Enter and the search button apply it right away. */
const searchDebounceMs = 500;

interface Props extends Pick<ComponentProps<'input'>, 'aria-label' | 'placeholder'> {
  className?: string;
  /** On small screens, a button opens the field in its own row, for toolbars without room for it. */
  collapsible?: boolean;
  /** Receives the trimmed search text once typing pauses, on Enter or on the search button. */
  onSearch: (search: string) => void;
  /** The applied search, e.g. from the URL; the field shows it when it changes from outside, such as on a reset. */
  value?: string;
}

/**
 * Search field of server-side lists: applies its text debounced while typing and immediately on Enter or with the
 * search button, which also cancels the pending debounced search.
 */
export function SearchInput({ className, collapsible = false, onSearch, value: appliedValue, ...props }: Props) {
  const [value, setValue] = useState(appliedValue ?? '');
  const [isOpen, setIsOpen] = useState(Boolean(appliedValue));
  const inputRef = useRef<HTMLInputElement>(null);
  const submitted = useRef(appliedValue ?? '');
  const apply = (search: string) => {
    if (search !== submitted.current) {
      submitted.current = search;
      onSearch(search);
    }
  };
  const { cancel, maybeExecute } = useDebouncer(apply, { wait: searchDebounceMs });

  // URL acknowledgements keep newer typing. Back/Forward and resets replace the draft and abandon pending work.
  useEffect(() => {
    if (appliedValue !== undefined && appliedValue !== submitted.current) {
      cancel();
      submitted.current = appliedValue;
      setValue(appliedValue);
      setIsOpen(Boolean(appliedValue));
    }
  }, [appliedValue, cancel]);

  function toggle() {
    if (isOpen) {
      // A hidden field must not keep filtering.
      cancel();
      setValue('');
      apply('');
      setIsOpen(false);
      return;
    }
    // Phones only show the keyboard when the field gets the focus within the tap.
    flushSync(() => setIsOpen(true));
    inputRef.current?.focus();
  }

  const form = (
    <form
      role='search'
      className={cn(
        'min-w-32 flex-1 md:max-w-72',
        collapsible && 'max-lg:order-last max-lg:max-w-none max-lg:basis-full',
        collapsible && !isOpen && 'max-lg:hidden',
        className,
      )}
      onSubmit={(event) => {
        event.preventDefault();
        cancel();
        apply(value.trim());
      }}
    >
      <InputGroup>
        <InputGroupInput
          ref={inputRef}
          type='search'
          maxLength={maxSearchLength}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            maybeExecute(event.target.value.trim());
          }}
          {...props}
        />
        <InputGroupAddon align='inline-end' className='has-[>button]:mr-0'>
          <InputGroupButton aria-label='Search' size='icon-xs' title='Search' type='submit'>
            <SearchIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );

  if (!collapsible) {
    return form;
  }
  return (
    <>
      <Button
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close search' : 'Open search'}
        className='max-md:ml-auto lg:hidden'
        size='icon'
        variant='ghost'
        onClick={toggle}
      >
        {isOpen ? <XIcon /> : <SearchIcon />}
      </Button>
      {form}
    </>
  );
}
