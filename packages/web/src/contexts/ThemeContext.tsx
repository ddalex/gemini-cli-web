/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type React from 'react';
import { createContext, useContext, useState, useMemo } from 'react';
import { createTheme, ThemeProvider as MuiThemeProvider } from '@mui/material';
import { CssBaseline } from '@mui/material';
import { themes } from '../theme/themes';

interface ThemeContextType {
  currentTheme: string;
  setTheme: (themeName: string) => void;
  availableThemes: string[];
}

const ThemeContext = createContext<ThemeContextType>({
  currentTheme: 'dark',
  setTheme: () => {},
  availableThemes: [],
});

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [currentThemeName, setCurrentThemeName] = useState('dark');

  const muiTheme = useMemo(() => {
    const themeDef = themes[currentThemeName] || themes['dark'];

    return createTheme({
      palette: {
        mode: themeDef.type,
        primary: {
          main: themeDef.AccentBlue,
        },
        secondary: {
          main: themeDef.AccentPurple,
        },
        background: {
          default: themeDef.Background,
          paper: themeDef.type === 'dark' ? '#181825' : '#FFFFFF', // Slightly offset paper
        },
        text: {
          primary: themeDef.Foreground,
          secondary: themeDef.Gray,
        },
        error: {
          main: themeDef.AccentRed,
        },
        warning: {
          main: themeDef.AccentYellow,
        },
        success: {
          main: themeDef.AccentGreen,
        },
        info: {
          main: themeDef.AccentCyan,
        },
      },
      components: {
        MuiPaper: {
          styleOverrides: {
            root: {
              backgroundImage: 'none', // Disable elevation overlay in dark mode
            },
          },
        },
      },
    });
  }, [currentThemeName]);

  return (
    <ThemeContext.Provider
      value={{
        currentTheme: currentThemeName,
        setTheme: setCurrentThemeName,
        availableThemes: Object.keys(themes),
      }}
    >
      <MuiThemeProvider theme={muiTheme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </ThemeContext.Provider>
  );
};
