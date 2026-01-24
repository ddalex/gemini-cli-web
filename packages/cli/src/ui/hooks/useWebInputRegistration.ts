/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useCallback } from 'react';
import { webInputHandlerRegistry } from '../../server/webInputHandler.js';
import type { ToolConfirmationOutcome } from '@google/gemini-cli-core';

interface UseWebInputRegistrationProps {
  onInput: (message: string) => void;
  onAbort: () => void;
  onToolConfirmation?: (callId: string, outcome: ToolConfirmationOutcome) => void;
}

/**
 * Hook to register handlers for Web UI input events.
 * This connects the CLI's input handling to the web server's callbacks.
 */
export function useWebInputRegistration({
  onInput,
  onAbort,
  onToolConfirmation,
}: UseWebInputRegistrationProps): void {
  // Wrap handlers in useCallback to maintain stable references
  const stableOnInput = useCallback(
    (message: string) => {
      onInput(message);
    },
    [onInput],
  );

  const stableOnAbort = useCallback(() => {
    onAbort();
  }, [onAbort]);

  const stableOnToolConfirmation = useCallback(
    (callId: string, outcome: ToolConfirmationOutcome) => {
      if (onToolConfirmation) {
        onToolConfirmation(callId, outcome);
      }
    },
    [onToolConfirmation],
  );

  useEffect(() => {
    // Register handlers with the global registry
    webInputHandlerRegistry.registerInputHandler(stableOnInput);
    webInputHandlerRegistry.registerAbortHandler(stableOnAbort);
    if (onToolConfirmation) {
      webInputHandlerRegistry.registerToolConfirmationHandler(
        stableOnToolConfirmation,
      );
    }

    // Cleanup on unmount
    return () => {
      webInputHandlerRegistry.clear();
    };
  }, [stableOnInput, stableOnAbort, stableOnToolConfirmation, onToolConfirmation]);
}
