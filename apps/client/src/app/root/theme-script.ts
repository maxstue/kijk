import { themeNames } from '@kijk/core/stores/theme-store';

/** Applied before paint; reads only the local theme preference. */
export const themeScript = `(() => {
        const systemMode = globalThis.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        let mode = systemMode;
        let theme = 'default';

        try {
          const stored = JSON.parse(globalThis.localStorage.getItem('kijk-theme'));

          if (stored?.mode === 'light' || stored?.mode === 'dark') {
            mode = stored.mode;
          }
          if (${JSON.stringify(themeNames)}.includes(stored?.theme)) {
            theme = stored.theme;
          }
        } catch {
          // Keep the system mode and default theme when browser storage is unavailable or invalid.
        }

        document.documentElement.classList.add(mode);
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = mode;
      })();`;
