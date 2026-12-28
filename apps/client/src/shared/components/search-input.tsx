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
  /** On phones, a button opens the field in its own row, for toolbars without room for it. */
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
  const [isOpen, setIsOpen] = useState(false);
  // An active search always stays visible, also after typing it on a wide screen and turning a tablet.
  const isShown = isOpen || value !== '';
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
    }
  }, [appliedValue, cancel]);

  function toggle() {
    if (isShown) {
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
        collapsible && 'max-md:order-last max-md:max-w-none max-md:basis-full',
        collapsible && !isShown && 'max-md:hidden',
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
            // Clearing the text must not close the field while typing.
            setIsOpen(true);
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
        aria-expanded={isShown}
        aria-label={isShown ? 'Close search' : 'Open search'}
        className='ml-auto md:hidden'
        size='icon'
        variant='ghost'
        onClick={toggle}
      >
        {isShown ? <XIcon /> : <SearchIcon />}
      </Button>
      {form}
    </>
  );
}
