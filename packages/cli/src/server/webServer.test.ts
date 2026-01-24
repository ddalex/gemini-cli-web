/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createServer, type Server } from 'node:net';
import { findAvailablePort, parseWebServerConfig } from './webServer.js';

// Mock the net module
vi.mock('node:net', () => ({
  createServer: vi.fn(),
}));

describe('webServer', () => {
  describe('findAvailablePort', () => {
    let mockServer: {
      once: ReturnType<typeof vi.fn>;
      listen: ReturnType<typeof vi.fn>;
      close: ReturnType<typeof vi.fn>;
    };

    beforeEach(() => {
      mockServer = {
        once: vi.fn(),
        listen: vi.fn(),
        close: vi.fn(),
      };
      vi.mocked(createServer).mockReturnValue(mockServer as unknown as Server);
    });

    afterEach(() => {
      vi.clearAllMocks();
    });

    it('should return the preferred port when available', async () => {
      // Mock server starts listening successfully
      mockServer.once.mockImplementation((event, callback) => {
        if (event === 'listening') {
          setTimeout(() => callback(), 0);
        }
        return mockServer;
      });
      mockServer.close.mockImplementation((callback) => {
        callback?.();
      });

      const port = await findAvailablePort(3901);
      expect(port).toBe(3901);
      expect(mockServer.listen).toHaveBeenCalledWith(3901);
    });

    it('should try next port when preferred port is in use', async () => {
      let callCount = 0;

      mockServer.once.mockImplementation((event, callback) => {
        if (event === 'error' && callCount === 0) {
          // First port fails
          setTimeout(() => callback(), 0);
        } else if (event === 'listening' && callCount === 1) {
          // Second port succeeds
          setTimeout(() => callback(), 0);
        }
        return mockServer;
      });

      mockServer.listen.mockImplementation(() => {
        callCount++;
      });

      mockServer.close.mockImplementation((callback) => {
        callback?.();
      });

      const port = await findAvailablePort(3901);
      expect(port).toBe(3902);
    });

    it('should throw error when no port is available after max attempts', async () => {
      // All ports fail
      mockServer.once.mockImplementation((event, callback) => {
        if (event === 'error') {
          setTimeout(() => callback(), 0);
        }
        return mockServer;
      });

      await expect(findAvailablePort(3901, 3)).rejects.toThrow(
        'Could not find an available port after 3 attempts starting from 3901',
      );
    });

    it('should use custom max attempts', async () => {
      // All ports fail
      mockServer.once.mockImplementation((event, callback) => {
        if (event === 'error') {
          setTimeout(() => callback(), 0);
        }
        return mockServer;
      });

      await expect(findAvailablePort(4000, 5)).rejects.toThrow(
        'Could not find an available port after 5 attempts starting from 4000',
      );
    });
  });

  describe('parseWebServerConfig', () => {
    it('should return default config when no arguments provided', () => {
      const config = parseWebServerConfig({});
      expect(config).toEqual({
        enabled: true,
        port: 3901,
        openBrowser: true,
      });
    });

    it('should respect web: false', () => {
      const config = parseWebServerConfig({ web: false });
      expect(config.enabled).toBe(false);
    });

    it('should respect web: true', () => {
      const config = parseWebServerConfig({ web: true });
      expect(config.enabled).toBe(true);
    });

    it('should respect noWeb: true (takes precedence over web)', () => {
      const config = parseWebServerConfig({ web: true, noWeb: true });
      expect(config.enabled).toBe(false);
    });

    it('should respect noWeb: false', () => {
      const config = parseWebServerConfig({ noWeb: false });
      expect(config.enabled).toBe(true);
    });

    it('should respect custom webPort', () => {
      const config = parseWebServerConfig({ webPort: 4000 });
      expect(config.port).toBe(4000);
    });

    it('should respect noBrowser: true', () => {
      const config = parseWebServerConfig({ noBrowser: true });
      expect(config.openBrowser).toBe(false);
    });

    it('should respect noBrowser: false', () => {
      const config = parseWebServerConfig({ noBrowser: false });
      expect(config.openBrowser).toBe(true);
    });

    it('should handle all options together', () => {
      const config = parseWebServerConfig({
        web: true,
        noWeb: false,
        webPort: 5000,
        noBrowser: true,
      });
      expect(config).toEqual({
        enabled: true,
        port: 5000,
        openBrowser: false,
      });
    });
  });
});
