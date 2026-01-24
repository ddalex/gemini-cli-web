/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { createElement, type ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '../../test-utils/render.js';
import { WebServerContext, useWebServer } from './WebServerContext.js';

describe('WebServerContext', () => {
  describe('useWebServer', () => {
    it('should return null when no provider is present', () => {
      const { result } = renderHook(() => useWebServer());

      expect(result.current).toBeNull();
    });

    it('should return the server when provided', () => {
      const mockServer = {
        broadcast: vi.fn(),
        broadcastToolUpdate: vi.fn(),
        sendInitialSync: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        getPort: vi.fn(),
        isInPassiveMode: vi.fn(),
      };

      const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(
          WebServerContext.Provider,
          { value: mockServer as never },
          children,
        );

      const { result } = renderHook(() => useWebServer(), { wrapper });

      expect(result.current).toBe(mockServer);
    });

    it('should return null when provider value is null', () => {
      const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(WebServerContext.Provider, { value: null }, children);

      const { result } = renderHook(() => useWebServer(), { wrapper });

      expect(result.current).toBeNull();
    });

    it('should return the provided server value', () => {
      const mockServer = { id: 1, broadcast: vi.fn() };

      const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(
          WebServerContext.Provider,
          { value: mockServer as never },
          children,
        );

      const { result } = renderHook(() => useWebServer(), { wrapper });

      // Verify the hook returns the context value
      expect(result.current).toEqual(mockServer);
    });
  });

  describe('WebServerContext', () => {
    it('should have default value of null', () => {
      // Access the default value directly through Consumer
      let contextValue: unknown;

      renderHook(() => {
        contextValue = useWebServer();
      });

      expect(contextValue).toBeNull();
    });
  });
});
