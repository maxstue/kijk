import { Input } from '@kijk/ui/components/input';
import type { ComponentProps } from 'react';
import { useState } from 'react';

import { formatDecimal, parseDecimal } from '@/shared/utils/decimal';

interface Props extends Omit<ComponentProps<typeof Input>, 'inputMode' | 'onChange' | 'type' | 'value'> {
  /** The input to render; pass `InputGroupInput` inside an input group. */
  component?: typeof Input;
  /** Whether the value is an amount of money, so "1.500" and "1,500" always mean 1500. */
  isMoney?: boolean;
  /** Called with `undefined` for an empty input and `NaN` for a text that is no number. */
  onValueChange: (value: number | undefined) => void;
  value?: number;
}

/**
 * Input for a decimal number with a comma or a point. A native number input drops the comma without notice when the
 * language of the browser does not use it.
 */
export function DecimalInput({ component: Control = Input, isMoney, onValueChange, value, ...props }: Props) {
  const [text, setText] = useState(() => formatDecimal(value));
  // The entered text stays as it is until the value changes from outside.
  const displayed = Object.is(parseDecimal(text, { isMoney }), value) ? text : formatDecimal(value);

  return (
    <Control
      autoComplete='off'
      {...props}
      inputMode='decimal'
      type='text'
      value={displayed}
      onChange={(event) => {
        setText(event.target.value);
        onValueChange(parseDecimal(event.target.value, { isMoney }));
      }}
    />
  );
}
