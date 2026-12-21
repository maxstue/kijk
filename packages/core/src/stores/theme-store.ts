import { browserStorage } from '@kijk/core/lib/browser-storage';
import { themeStorageKey } from '@kijk/core/lib/constants';
import { create } from 'zustand';

type ThemeMode = 'light' | 'dark' | 'system';

/** Names of the color themes; `@kijk/ui` styles each of them through the `data-theme` attribute. */
export const themeNames = ['default', 'paper', 'meadow', 'terminal', 'pop'] as const;

/** Name of a color theme. */
export type ThemeName = (typeof themeNames)[number];

interface Storage {
  mode: ThemeMode;
  theme?: ThemeName;
}

interface State {
  mode: ThemeMode;
  theme: ThemeName;
  actions: {
    setMode: (mode: ThemeMode) => void;
    setTheme: (theme: ThemeName) => void;
  };
}

/** Store with the theme mode (light, dark or system) and the color theme, persisted in browser storage. */
export const useThemeStore = create<State>((set, get) => ({
  mode: 'system',
  theme: 'default',
  actions: {
    setMode(mode) {
      browserStorage.setItem<Storage>(themeStorageKey, { mode, theme: get().theme });
      set({ mode });
    },
    setTheme(theme) {
      browserStorage.setItem<Storage>(themeStorageKey, { mode: get().mode, theme });
      set({ theme });
    },
  },
}));

/** Reads this device's preference after hydration, without sharing browser state with SSR requests. */
export function hydrateTheme() {
  try {
    const stored = browserStorage.getItem<Storage>(themeStorageKey);
    useThemeStore.setState({
      mode: stored?.mode ?? 'system',
      theme: themeNames.find((name) => name === stored?.theme) ?? 'default',
    });
  } catch {
    // An unavailable or corrupt preference must not prevent the app from starting.
  }
}

/** Returns the actions of the theme store. */
export const useThemeStoreActions = () => useThemeStore((state) => state.actions);
