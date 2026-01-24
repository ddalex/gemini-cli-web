/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '../../test-utils/render.js';
import { useWebInputRegistration } from './useWebInputRegistration.js';
import { webInputHandlerRegistry } from '../../server/webInputHandler.js';
import { ToolConfirmationOutcome } from '@google/gemini-cli-core';

describe('useWebInputRegistration', () => {
  beforeEach(() => {
    webInputHandlerRegistry.clear();
  });

  afterEach(() => {
    webInputHandlerRegistry.clear();
  });

  it('should register input and abort handlers on mount', () => {
    const onInput = vi.fn();
    const onAbort = vi.fn();

    renderHook(() =>
      useWebInputRegistration({
        onInput,
        onAbort,
      }),
    );

    // Verify handlers are registered by calling them through the registry
    webInputHandlerRegistry.handleInput('test message');
    expect(onInput).toHaveBeenCalledWith('test message');

    webInputHandlerRegistry.handleAbort();
    expect(onAbort).toHaveBeenCalled();
  });

  it('should register tool confirmation handler when provided', () => {
    const onInput = vi.fn();
    const onAbort = vi.fn();
    const onToolConfirmation = vi.fn();

    renderHook(() =>
      useWebInputRegistration({
        onInput,
        onAbort,
        onToolConfirmation,
      }),
    );

    webInputHandlerRegistry.handleToolConfirmation(
      'call-123',
      ToolConfirmationOutcome.ProceedOnce,
    );
    expect(onToolConfirmation).toHaveBeenCalledWith(
      'call-123',
      ToolConfirmationOutcome.ProceedOnce,
    );
  });

  it('should not register tool confirmation handler when not provided', () => {
    const onInput = vi.fn();
    const onAbort = vi.fn();

    renderHook(() =>
      useWebInputRegistration({
        onInput,
        onAbort,
      }),
    );

    // Should return false when no handler is registered
    const result = webInputHandlerRegistry.handleToolConfirmation(
      'call-123',
      ToolConfirmationOutcome.Cancel,
    );
    expect(result).toBe(false);
  });

  it('should clear handlers on unmount', () => {
    const onInput = vi.fn();
    const onAbort = vi.fn();

    const { unmount } = renderHook(() =>
      useWebInputRegistration({
        onInput,
        onAbort,
      }),
    );

    // Verify handlers work before unmount
    expect(webInputHandlerRegistry.handleInput('test')).toBe(true);

    unmount();

    // Verify handlers are cleared after unmount
    expect(webInputHandlerRegistry.handleInput('test')).toBe(false);
    expect(webInputHandlerRegistry.handleAbort()).toBe(false);
  });

  it('should update handlers when props change', () => {
    const onInput1 = vi.fn();
    const onInput2 = vi.fn();
    const onAbort = vi.fn();

    const { rerender } = renderHook(
      ({ onInput }) =>
        useWebInputRegistration({
          onInput,
          onAbort,
        }),
      {
        initialProps: { onInput: onInput1 },
      },
    );

    // First handler should be called
    webInputHandlerRegistry.handleInput('first');
    expect(onInput1).toHaveBeenCalledWith('first');
    expect(onInput2).not.toHaveBeenCalled();

    // Change the handler
    rerender({ onInput: onInput2 });

    // New handler should be called
    webInputHandlerRegistry.handleInput('second');
    expect(onInput2).toHaveBeenCalledWith('second');
  });

  it('should handle multiple different inputs correctly', () => {
    const onInput = vi.fn();
    const onAbort = vi.fn();

    renderHook(() =>
      useWebInputRegistration({
        onInput,
        onAbort,
      }),
    );

    webInputHandlerRegistry.handleInput('message 1');
    webInputHandlerRegistry.handleInput('message 2');
    webInputHandlerRegistry.handleInput('message 3');

    expect(onInput).toHaveBeenCalledTimes(3);
    expect(onInput).toHaveBeenNthCalledWith(1, 'message 1');
    expect(onInput).toHaveBeenNthCalledWith(2, 'message 2');
    expect(onInput).toHaveBeenNthCalledWith(3, 'message 3');
  });

  it('should handle tool confirmation with all outcome types', () => {
    const onInput = vi.fn();
    const onAbort = vi.fn();
    const onToolConfirmation = vi.fn();

    renderHook(() =>
      useWebInputRegistration({
        onInput,
        onAbort,
        onToolConfirmation,
      }),
    );

    webInputHandlerRegistry.handleToolConfirmation(
      'call-1',
      ToolConfirmationOutcome.ProceedOnce,
    );
    webInputHandlerRegistry.handleToolConfirmation(
      'call-2',
      ToolConfirmationOutcome.ProceedAlways,
    );
    webInputHandlerRegistry.handleToolConfirmation(
      'call-3',
      ToolConfirmationOutcome.Cancel,
    );

    expect(onToolConfirmation).toHaveBeenCalledTimes(3);
    expect(onToolConfirmation).toHaveBeenNthCalledWith(
      1,
      'call-1',
      ToolConfirmationOutcome.ProceedOnce,
    );
    expect(onToolConfirmation).toHaveBeenNthCalledWith(
      2,
      'call-2',
      ToolConfirmationOutcome.ProceedAlways,
    );
    expect(onToolConfirmation).toHaveBeenNthCalledWith(
      3,
      'call-3',
      ToolConfirmationOutcome.Cancel,
    );
  });
});
