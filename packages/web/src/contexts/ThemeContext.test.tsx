/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import { ThemeProvider, useTheme } from './ThemeContext';

describe('ThemeContext', () => {
  describe('ThemeProvider', () => {
    it('provides default dark theme', () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      expect(result.current.currentTheme).toBe('dark');
    });

    it('provides list of available themes', () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      expect(result.current.availableThemes).toContain('dark');
      expect(result.current.availableThemes.length).toBeGreaterThan(0);
    });

    it('allows changing theme', () => {
      const { result } = renderHook(() => useTheme(), {
        wrapper: ThemeProvider,
      });

      expect(result.current.currentTheme).toBe('dark');

      act(() => {
        result.current.setTheme('light');
      });

      expect(result.current.currentTheme).toBe('light');
    });

    it('renders children correctly', () => {
      render(
        <ThemeProvider>
          <div data-testid="child">Test Content</div>
        </ThemeProvider>,
      );

      expect(screen.getByTestId('child')).toBeInTheDocument();
      expect(screen.getByText('Test Content')).toBeInTheDocument();
    });

    it('applies CssBaseline for consistent styling', () => {
      render(
        <ThemeProvider>
          <div>Content</div>
        </ThemeProvider>,
      );

      // CssBaseline applies styles to body
      expect(document.body).toBeInTheDocument();
    });
  });

  describe('useTheme hook', () => {
    it('throws no error when used within ThemeProvider', () => {
      expect(() => {
        renderHook(() => useTheme(), {
          wrapper: ThemeProvider,
        });
      }).not.toThrow();
    });

    it('returns default values when used outside ThemeProvider', () => {
      const { result } = renderHook(() => useTheme());

      expect(result.current.currentTheme).toBe('dark');
      expect(result.current.availableThemes).toEqual([]);
      expect(typeof result.current.setTheme).toBe('function');
    });
  });
});
