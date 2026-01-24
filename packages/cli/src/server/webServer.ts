/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { createServer, type Server } from 'node:net';

/**
 * Find an available port, starting from the preferred port.
 * If the preferred port is in use, it will try subsequent ports.
 *
 * @param preferred The preferred port to start with
 * @param maxAttempts Maximum number of ports to try
 * @returns The first available port found
 */
export async function findAvailablePort(
  preferred: number,
  maxAttempts: number = 10,
): Promise<number> {
  for (let i = 0; i < maxAttempts; i++) {
    const port = preferred + i;
    const isAvailable = await checkPortAvailable(port);
    if (isAvailable) {
      return port;
    }
  }
  throw new Error(
    `Could not find an available port after ${maxAttempts} attempts starting from ${preferred}`,
  );
}

/**
 * Check if a port is available
 */
function checkPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server: Server = createServer();

    server.once('error', () => {
      resolve(false);
    });

    server.once('listening', () => {
      server.close(() => {
        resolve(true);
      });
    });

    server.listen(port);
  });
}

/**
 * Web server configuration options
 */
export interface WebServerConfig {
  enabled: boolean;
  port: number;
  openBrowser: boolean;
}

/**
 * Parse CLI arguments into web server configuration
 */
export function parseWebServerConfig(argv: {
  web?: boolean;
  noWeb?: boolean;
  webPort?: number;
  noBrowser?: boolean;
}): WebServerConfig {
  // noWeb takes precedence over web
  const enabled = !argv.noWeb && (argv.web ?? true);

  return {
    enabled,
    port: argv.webPort ?? 3901,
    openBrowser: !argv.noBrowser,
  };
}
