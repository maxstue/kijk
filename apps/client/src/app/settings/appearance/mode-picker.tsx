import { useThemeStore, useThemeStoreActions } from '@kijk/core/stores/theme-store';
import { Label } from '@kijk/ui/components/label';
import { RadioGroup } from '@kijk/ui/components/radio-group';
import { MoonIcon, SunIcon, SunMoonIcon } from 'lucide-react';

import { OptionCard } from './option-card';

/** Radio group to choose the light, dark or system mode. */
export function ModePicker() {
  const { mode } = useThemeStore();
  const { setMode } = useThemeStoreActions();

  return (
    <div className='space-y-1.5'>
      <Label id='mode-picker-label' className='text-xs'>
        Mode
      </Label>
      <RadioGroup
        aria-labelledby='mode-picker-label'
        className='grid-cols-1 sm:grid-cols-3'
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
