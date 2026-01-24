/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/* eslint-disable no-console */
export function installLogInterceptor() {
  const originalError = console.error;
  const originalWarn = console.warn;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sendLog = (level: string, args: any[]) => {
    const message = args
      .map((a) =>
        a instanceof Error
          ? `${a.message}\n${a.stack}`
          : typeof a === 'object'
            ? JSON.stringify(a)
            : String(a),
      )
      .join(' ');

    // Try to send via fetch first as it's simpler than hooking into the react-managed WS
    // Fire and forget
    void fetch('/api/telemetry/client-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        level,
        message,
        timestamp: new Date().toISOString(),
      }),
    }).catch(() => {}); // Ignore errors if server is down
  };

  console.error = (...args) => {
    originalError(...args);
    sendLog('error', args);
  };

  console.warn = (...args) => {
    originalWarn(...args);
    sendLog('warn', args);
  };

  window.onerror = (message, source, lineno, colno, error) => {
    sendLog('error', [
      `Uncaught Exception: ${message} at ${source}:${lineno}:${colno}`,
      error,
    ]);
  };

  window.onunhandledrejection = (event) => {
    sendLog('error', [`Unhandled Rejection:`, event.reason]);
  };
}
