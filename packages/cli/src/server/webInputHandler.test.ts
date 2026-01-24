/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ToolConfirmationOutcome, debugLogger } from '@google/gemini-cli-core';
import { webInputHandlerRegistry } from './webInputHandler.js';

// Mock debugLogger
vi.mock('@google/gemini-cli-core', async () => {
  const actual = await vi.importActual('@google/gemini-cli-core');
  return {
    ...actual,
    debugLogger: {
      warn: vi.fn(),
      log: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    },
  };
});

describe('webInputHandlerRegistry', () => {
  beforeEach(() => {
    webInputHandlerRegistry.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    webInputHandlerRegistry.clear();
  });

  describe('registerInputHandler', () => {
    it('should register an input handler', () => {
      const handler = vi.fn();
      webInputHandlerRegistry.registerInputHandler(handler);

      const result = webInputHandlerRegistry.handleInput('test message');

      expect(result).toBe(true);
      expect(handler).toHaveBeenCalledWith('test message');
    });
  });

  describe('registerAbortHandler', () => {
    it('should register an abort handler', () => {
      const handler = vi.fn();
      webInputHandlerRegistry.registerAbortHandler(handler);

      const result = webInputHandlerRegistry.handleAbort();

      expect(result).toBe(true);
      expect(handler).toHaveBeenCalled();
    });
  });

  describe('registerToolConfirmationHandler', () => {
    it('should register a tool confirmation handler', () => {
      const handler = vi.fn();
      webInputHandlerRegistry.registerToolConfirmationHandler(handler);

      const result = webInputHandlerRegistry.handleToolConfirmation(
        'call-123',
        ToolConfirmationOutcome.ProceedOnce,
      );

      expect(result).toBe(true);
      expect(handler).toHaveBeenCalledWith(
        'call-123',
        ToolConfirmationOutcome.ProceedOnce,
      );
    });
  });

  describe('handleInput', () => {
    it('should return false and log warning when no handler registered', () => {
      const result = webInputHandlerRegistry.handleInput('test');

      expect(result).toBe(false);
      expect(debugLogger.warn).toHaveBeenCalledWith(
        'Web input received but no handler registered',
      );
    });

    it('should call the registered handler and return true', () => {
      const handler = vi.fn();
      webInputHandlerRegistry.registerInputHandler(handler);

      const result = webInputHandlerRegistry.handleInput('hello world');

      expect(result).toBe(true);
      expect(handler).toHaveBeenCalledWith('hello world');
    });
  });

  describe('handleAbort', () => {
    it('should return false and log warning when no handler registered', () => {
      const result = webInputHandlerRegistry.handleAbort();

      expect(result).toBe(false);
      expect(debugLogger.warn).toHaveBeenCalledWith(
        'Web abort received but no handler registered',
      );
    });

    it('should call the registered handler and return true', () => {
      const handler = vi.fn();
      webInputHandlerRegistry.registerAbortHandler(handler);

      const result = webInputHandlerRegistry.handleAbort();

      expect(result).toBe(true);
      expect(handler).toHaveBeenCalled();
    });
  });

  describe('handleToolConfirmation', () => {
    it('should return false and log warning when no handler registered', () => {
      const result = webInputHandlerRegistry.handleToolConfirmation(
        'call-456',
        ToolConfirmationOutcome.Cancel,
      );

      expect(result).toBe(false);
      expect(debugLogger.warn).toHaveBeenCalledWith(
        'Web tool confirmation received but no handler registered',
      );
    });

    it('should call the registered handler with correct arguments', () => {
      const handler = vi.fn();
      webInputHandlerRegistry.registerToolConfirmationHandler(handler);

      webInputHandlerRegistry.handleToolConfirmation(
        'call-789',
        ToolConfirmationOutcome.ProceedAlways,
      );

      expect(handler).toHaveBeenCalledWith(
        'call-789',
        ToolConfirmationOutcome.ProceedAlways,
      );
    });
  });

  describe('clear', () => {
    it('should clear all handlers', () => {
      const inputHandler = vi.fn();
      const abortHandler = vi.fn();
      const confirmHandler = vi.fn();

      webInputHandlerRegistry.registerInputHandler(inputHandler);
      webInputHandlerRegistry.registerAbortHandler(abortHandler);
      webInputHandlerRegistry.registerToolConfirmationHandler(confirmHandler);

      webInputHandlerRegistry.clear();

      // All handlers should now be null
      expect(webInputHandlerRegistry.handleInput('test')).toBe(false);
      expect(webInputHandlerRegistry.handleAbort()).toBe(false);
      expect(
        webInputHandlerRegistry.handleToolConfirmation(
          'call',
          ToolConfirmationOutcome.Cancel,
        ),
      ).toBe(false);

      // Original handlers should not be called
      expect(inputHandler).not.toHaveBeenCalled();
      expect(abortHandler).not.toHaveBeenCalled();
      expect(confirmHandler).not.toHaveBeenCalled();
    });
  });

  describe('handler replacement', () => {
    it('should replace existing input handler', () => {
      const handler1 = vi.fn();
      const handler2 = vi.fn();

      webInputHandlerRegistry.registerInputHandler(handler1);
      webInputHandlerRegistry.registerInputHandler(handler2);
      webInputHandlerRegistry.handleInput('test');

      expect(handler1).not.toHaveBeenCalled();
      expect(handler2).toHaveBeenCalledWith('test');
    });

    it('should replace existing abort handler', () => {
      const handler1 = vi.fn();
      const handler2 = vi.fn();

      webInputHandlerRegistry.registerAbortHandler(handler1);
      webInputHandlerRegistry.registerAbortHandler(handler2);
      webInputHandlerRegistry.handleAbort();

      expect(handler1).not.toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();
    });
  });
});
