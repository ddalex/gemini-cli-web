/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { createContext, useContext } from 'react';
import type { GeminiServer } from '@google/gemini-cli-server';

/**
 * Context for the web server instance.
 * This allows components to access the server for broadcasting events.
 */
export const WebServerContext = createContext<GeminiServer | null>(null);

/**
 * Hook to access the web server instance.
 */
export function useWebServer(): GeminiServer | null {
  return useContext(WebServerContext);
}
