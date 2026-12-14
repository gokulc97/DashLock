import React, {createContext, useContext, useMemo} from 'react';
import {AppTheme, createTheme} from './themes';
import {useSettingsStore} from '@/app/store/useSettingsStore';

const ThemeContext = createContext<AppTheme>(createTheme('amoled', '#FF5E7E'));

export const ThemeProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const themeMode = useSettingsStore(s => s.themeMode);
  const accentColor = useSettingsStore(s => s.accentColor);

  const theme = useMemo(() => createTheme(themeMode, accentColor), [themeMode, accentColor]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
};

export function useTheme(): AppTheme {
  return useContext(ThemeContext);
}
