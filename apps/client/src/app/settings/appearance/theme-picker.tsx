import { useThemeStore, useThemeStoreActions, type ThemeName } from '@kijk/core/stores/theme-store';
import { Label } from '@kijk/ui/components/label';
import { RadioGroup } from '@kijk/ui/components/radio-group';

import { OptionCard } from './option-card';

interface ThemeOption {
  name: ThemeName;
  title: string;
  description: string;
}

const themeOptions: ThemeOption[] = [
  { name: 'default', title: 'Default', description: 'Clean and neutral' },
  { name: 'paper', title: 'Paper', description: 'Warm tones, serif headings' },
  { name: 'meadow', title: 'Meadow', description: 'Fresh greens, round shapes' },
  { name: 'terminal', title: 'Terminal', description: 'Monospace, square corners' },
  { name: 'pop', title: 'Pop', description: 'Comic colors, bold outlines' },
];

/** Radio group to choose the color theme. Each option is a preview in its own colors, font and shapes. */
export function ThemePicker() {
  const { theme } = useThemeStore();
  const { setTheme } = useThemeStoreActions();

  return (
    <div className='space-y-1.5'>
      <Label id='theme-picker-label' className='text-xs'>
        Theme
      </Label>
      <RadioGroup
        aria-labelledby='theme-picker-label'
        className='grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        value={theme}
        onValueChange={(value: ThemeName) => setTheme(value)}
      >
        {themeOptions.map(({ name, title, description }) => (
          <OptionCard key={name} data-theme={name} title={title} value={name}>
            <span className='text-muted-foreground text-xs font-normal'>{description}</span>
            <span aria-hidden className='flex gap-1.5'>
              <span className='bg-primary h-5 flex-1 rounded-md' />
              <span className='bg-accent h-5 flex-1 rounded-md' />
              <span className='bg-chart-2 h-5 flex-1 rounded-md' />
              <span className='bg-chart-4 h-5 flex-1 rounded-md' />
            </span>
          </OptionCard>
        ))}
      </RadioGroup>
    </div>
  );
}
