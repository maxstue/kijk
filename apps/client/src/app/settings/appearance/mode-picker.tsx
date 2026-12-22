import { useThemeStore, useThemeStoreActions } from '@kijk/core/stores/theme-store';
import { RadioGroup } from '@kijk/ui/components/radio-group';
import { MoonIcon, SunIcon, SunMoonIcon } from 'lucide-react';

import { OptionCard } from './option-card';

/** Radio group to choose the light, dark or system mode. */
export function ModePicker() {
  const { mode } = useThemeStore();
  const { setMode } = useThemeStoreActions();

  return (
    <div className='space-y-3'>
      <div className='space-y-1'>
        <h3 id='mode-picker-label' className='font-medium'>
          Mode
        </h3>
        <p id='mode-picker-hint' className='text-muted-foreground text-sm'>
          System follows your device setting.
        </p>
      </div>
      <RadioGroup
        aria-describedby='mode-picker-hint'
        aria-labelledby='mode-picker-label'
        className='grid-cols-3'
        value={mode}
        onValueChange={(value: typeof mode) => setMode(value)}
      >
        <OptionCard title='Light' value='light' icon={<SunIcon aria-hidden className='size-5' />} />
        <OptionCard title='Dark' value='dark' icon={<MoonIcon aria-hidden className='size-5' />} />
        <OptionCard title='System' value='system' icon={<SunMoonIcon aria-hidden className='size-5' />} />
      </RadioGroup>
    </div>
  );
}
