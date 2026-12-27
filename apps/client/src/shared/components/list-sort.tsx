import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@kijk/ui/components/select';

import { DisplayOption } from '@/shared/components/display-menu';

/** A sort order to choose. */
export interface ListOption<TValue extends string> {
  value: TValue;
  label: string;
}

interface Props<TValue extends string> {
  value: TValue;
  options: ReadonlyArray<ListOption<TValue>>;
  onChange: (value: TValue) => void;
}

/** The sort order in the display menu of a list without sortable column headers. */
export function ListSort<TValue extends string>({ value, options, onChange }: Props<TValue>) {
  return (
    <DisplayOption label='Sort by'>
      <Select
        items={options}
        value={value}
        onValueChange={(next) => {
          const option = options.find((item) => item.value === next);
          if (option) {
            onChange(option.value);
          }
        }}
      >
        <SelectTrigger aria-label='Sort by'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </DisplayOption>
  );
}
