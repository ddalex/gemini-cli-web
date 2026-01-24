/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { ToolConfirmationOutcome, debugLogger } from '@google/gemini-cli-core';

/**
 * Callback type for handling input from the Web UI
 */
export type WebInputHandler = (message: string) => void;

/**
 * Callback type for handling abort requests from the Web UI
 */
export type WebAbortHandler = () => void;

/**
 * Callback type for handling tool confirmations from the Web UI
 */
export type WebToolConfirmationHandler = (
  callId: string,
  outcome: ToolConfirmationOutcome,
) => void;

/**
 * Registry for Web UI input handlers.
 * This allows the CLI components to register handlers that the web server can call.
 */
class WebInputHandlerRegistry {
  private inputHandler: WebInputHandler | null = null;
  private abortHandler: WebAbortHandler | null = null;
  private toolConfirmationHandler: WebToolConfirmationHandler | null = null;

  /**
   * Register the input handler from the CLI
   */
  registerInputHandler(handler: WebInputHandler): void {
    this.inputHandler = handler;
  }

  /**
   * Register the abort handler from the CLI
   */
  registerAbortHandler(handler: WebAbortHandler): void {
    this.abortHandler = handler;
  }

  /**
   * Register the tool confirmation handler from the CLI
   */
  registerToolConfirmationHandler(handler: WebToolConfirmationHandler): void {
    this.toolConfirmationHandler = handler;
  }

  /**
   * Handle input from Web UI - called by the server
   */
  handleInput(message: string): boolean {
    debugLogger.log(`[WebInputHandler] handleInput called: "${message.substring(0, 50)}...", hasHandler=${!!this.inputHandler}`);
    if (this.inputHandler) {
      this.inputHandler(message);
      debugLogger.log(`[WebInputHandler] Handler invoked successfully`);
      return true;
    }
    debugLogger.warn('Web input received but no handler registered');
    return false;
  }

  /**
   * Handle abort request from Web UI - called by the server
   */
  handleAbort(): boolean {
    if (this.abortHandler) {
      this.abortHandler();
      return true;
    }
    debugLogger.warn('Web abort received but no handler registered');
    return false;
  }

  /**
   * Handle tool confirmation from Web UI - called by the server
   */
  handleToolConfirmation(
    callId: string,
    outcome: ToolConfirmationOutcome,
  ): boolean {
    if (this.toolConfirmationHandler) {
      this.toolConfirmationHandler(callId, outcome);
      return true;
    }
    debugLogger.warn('Web tool confirmation received but no handler registered');
    return false;
  }

  /**
   * Clear all handlers (for cleanup)
   */
  clear(): void {
    this.inputHandler = null;
    this.abortHandler = null;
    this.toolConfirmationHandler = null;
  }
}

// Singleton instance
export const webInputHandlerRegistry = new WebInputHandlerRegistry();
