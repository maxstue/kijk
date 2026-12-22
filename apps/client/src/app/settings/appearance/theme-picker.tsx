import { useThemeStore, useThemeStoreActions, type ThemeName } from '@kijk/core/stores/theme-store';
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
    <div className='space-y-3'>
      <div className='space-y-1'>
        <h3 id='theme-picker-label' className='font-medium'>
          Theme
        </h3>
        <p id='theme-picker-hint' className='text-muted-foreground text-sm'>
          Colors, fonts and shapes of the app.
        </p>
      </div>
      <RadioGroup
        aria-describedby='theme-picker-hint'
        aria-labelledby='theme-picker-label'
        className='grid-cols-1 @md:grid-cols-2 @xl:grid-cols-3'
        value={theme}
        onValueChange={(value: ThemeName) => setTheme(value)}
      >
        {themeOptions.map(({ name, title, description }) => (
          <OptionCard key={name} data-theme={name} title={title} description={description} value={name}>
            <span aria-hidden className='mt-auto flex gap-1.5'>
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
