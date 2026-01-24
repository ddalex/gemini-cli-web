/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
// eslint-disable-next-line import/no-internal-modules
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { installLogInterceptor } from './utils/logInterceptor';

installLogInterceptor();

// Catppuccin Mocha inspired dark theme with improved readability
const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#89B4FA', // Soft blue
      light: '#B4BEFE',
      dark: '#7287FD',
      contrastText: '#1E1E2E',
    },
    secondary: {
      main: '#CBA6F7', // Mauve/Purple
      light: '#F5C2E7',
      dark: '#B4BEFE',
      contrastText: '#1E1E2E',
    },
    error: {
      main: '#F38BA8',
      light: '#EBA0AC',
      dark: '#E64553',
    },
    warning: {
      main: '#FAB387', // Peach
      light: '#F9E2AF',
      dark: '#E64553',
      contrastText: '#1E1E2E',
    },
    info: {
      main: '#89DCEB', // Sky
      light: '#94E2D5',
      dark: '#74C7EC',
    },
    success: {
      main: '#A6E3A1', // Green
      light: '#94E2D5',
      dark: '#40A02B',
    },
    background: {
      default: '#1E1E2E', // Base
      paper: '#181825', // Mantle
    },
    text: {
      primary: '#CDD6F4', // Text
      secondary: '#A6ADC8', // Subtext0
      disabled: '#6C7086', // Overlay0
    },
    divider: '#313244', // Surface0
    action: {
      hover: 'rgba(137, 180, 250, 0.08)',
      selected: 'rgba(137, 180, 250, 0.16)',
      disabled: '#45475A',
      disabledBackground: '#313244',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontSize: '2.5rem',
      fontWeight: 600,
      letterSpacing: '-0.02em',
    },
    h2: {
      fontSize: '2rem',
      fontWeight: 600,
      letterSpacing: '-0.01em',
    },
    h3: {
      fontSize: '1.5rem',
      fontWeight: 600,
    },
    h4: {
      fontSize: '1.25rem',
      fontWeight: 600,
    },
    h5: {
      fontSize: '1.1rem',
      fontWeight: 600,
    },
    h6: {
      fontSize: '1rem',
      fontWeight: 600,
    },
    body1: {
      fontSize: '0.95rem',
      lineHeight: 1.6,
    },
    body2: {
      fontSize: '0.875rem',
      lineHeight: 1.5,
    },
    caption: {
      fontSize: '0.8rem',
      color: '#A6ADC8',
    },
    button: {
      textTransform: 'none',
      fontWeight: 500,
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          scrollbarWidth: 'thin',
          scrollbarColor: '#45475A #1E1E2E',
          '&::-webkit-scrollbar': {
            width: '8px',
            height: '8px',
          },
          '&::-webkit-scrollbar-track': {
            background: '#1E1E2E',
          },
          '&::-webkit-scrollbar-thumb': {
            background: '#45475A',
            borderRadius: '4px',
            '&:hover': {
              background: '#585B70',
            },
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: '#181825',
          borderBottom: '1px solid #313244',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: '#11111B', // Crust
          borderRight: '1px solid #313244',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 500,
        },
        outlined: {
          borderColor: '#45475A',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 6,
        },
        contained: {
          boxShadow: 'none',
          '&:hover': {
            boxShadow: 'none',
          },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            '& fieldset': {
              borderColor: '#45475A',
            },
            '&:hover fieldset': {
              borderColor: '#585B70',
            },
            '&.Mui-focused fieldset': {
              borderColor: '#89B4FA',
            },
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundColor: '#1E1E2E',
          border: '1px solid #313244',
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: '#1E1E2E',
          border: '1px solid #313244',
        },
      },
    },
    MuiListSubheader: {
      styleOverrides: {
        root: {
          backgroundColor: '#181825',
          color: '#A6ADC8',
          fontWeight: 600,
          fontSize: '0.75rem',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: '#313244',
          color: '#CDD6F4',
          fontSize: '0.8rem',
          padding: '8px 12px',
        },
      },
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider theme={darkTheme}>
      <CssBaseline />
      <App />
    </ThemeProvider>
  </React.StrictMode>,
);
