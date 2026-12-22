import { useThemeStore } from '@kijk/core/stores/theme-store';
import { useEffect } from 'react';

/** Applies the stored theme mode (light, dark or system) and color theme to the document. Renders nothing. */
export function ThemeModeSwitcher() {
  const { mode, theme } = useThemeStore();

  useEffect(() => {
    globalThis.document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const root = globalThis.document.documentElement;

    // `color-scheme` also switches native controls and scrollbars.
    const applyMode = (resolvedMode: 'light' | 'dark') => {
      root.classList.remove('light', 'dark');
      root.classList.add(resolvedMode);
      root.style.colorScheme = resolvedMode;
    };

    if (mode !== 'system') {
      applyMode(mode ?? 'light');
      return;
    }

    const mediaQuery = globalThis.matchMedia('(prefers-color-scheme: dark)');
    const applySystemTheme = () => applyMode(mediaQuery.matches ? 'dark' : 'light');

    applySystemTheme();
    mediaQuery.addEventListener('change', applySystemTheme);
    return () => mediaQuery.removeEventListener('change', applySystemTheme);
  }, [mode]);

  return undefined;
}
