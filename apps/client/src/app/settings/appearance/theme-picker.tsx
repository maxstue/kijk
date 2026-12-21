import { useThemeStore, useThemeStoreActions, type ThemeName } from '@kijk/core/stores/theme-store';
import { Label } from '@kijk/ui/components/label';
import { RadioGroup, RadioGroupItem } from '@kijk/ui/components/radio-group';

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
          <Label
            key={name}
            data-theme={name}
            className='bg-background text-foreground border-border has-data-checked:border-primary has-data-checked:ring-primary flex-col items-stretch gap-3 rounded-lg border p-4 font-sans leading-normal has-data-checked:ring-1'
          >
            <span className='flex items-center justify-between gap-2'>
              <span className='font-heading text-base font-semibold'>{title}</span>
              <RadioGroupItem aria-label={title} value={name} />
            </span>
            <span className='text-muted-foreground text-xs font-normal'>{description}</span>
            <span aria-hidden className='flex gap-1.5'>
              <span className='bg-primary h-5 flex-1 rounded-md' />
              <span className='bg-accent h-5 flex-1 rounded-md' />
              <span className='bg-chart-2 h-5 flex-1 rounded-md' />
              <span className='bg-chart-4 h-5 flex-1 rounded-md' />
            </span>
          </Label>
        ))}
      </RadioGroup>
    </div>
  );
}
