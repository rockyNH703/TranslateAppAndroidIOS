import * as SystemUI from 'expo-system-ui';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

import { useSettings } from '@/store/settings';
import { logWarn } from '@/utils/log';

import { palettes, type ColorScheme, type Palette } from './tokens';

export interface Theme {
  scheme: ColorScheme;
  colors: Palette;
}

const THEMES: Record<ColorScheme, Theme> = {
  light: { scheme: 'light', colors: palettes.light },
  dark: { scheme: 'dark', colors: palettes.dark },
};

const ThemeContext = createContext<Theme>(THEMES.light);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSettings((state) => state.theme);
  const system = useColorScheme();
  const scheme: ColorScheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const theme = THEMES[scheme];

  useEffect(() => {
    // Keep native surfaces (alerts, keyboard, share sheet) in step with the in-app choice.
    if (Platform.OS !== 'web') Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.colors.background).catch((error: unknown) =>
      logWarn('Could not set the root background colour', error),
    );
  }, [theme]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
