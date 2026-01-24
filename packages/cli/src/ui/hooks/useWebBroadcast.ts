/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback } from 'react';
import type { StreamingState } from '../types.js';
import { getWebServer } from '../../gemini.js';
import type { TrackedToolCall } from './useReactToolScheduler.js';

/**
 * Hook for broadcasting CLI events to the Web UI.
 * This provides methods to send various types of updates to connected web clients.
 */
export function useWebBroadcast() {
  /**
   * Broadcast a user message to Web UI
   */
  const broadcastUserMessage = useCallback((content: string) => {
    const server = getWebServer();
    if (server) {
      server.broadcast('user_message', { content });
    }
  }, []);

  /**
   * Broadcast a streaming chunk from the model to Web UI
   */
  const broadcastChunk = useCallback((content: string) => {
    const server = getWebServer();
    if (server) {
      server.broadcast('chunk', { content });
    }
  }, []);

  /**
   * Broadcast tool call updates to Web UI
   */
  const broadcastToolUpdate = useCallback((toolCalls: TrackedToolCall[]) => {
    const server = getWebServer();
    if (server) {
      server.broadcastToolUpdate(toolCalls);
    }
  }, []);

  /**
   * Broadcast streaming state changes to Web UI
   */
  const broadcastStreamingState = useCallback((state: StreamingState) => {
    const server = getWebServer();
    if (server) {
      server.broadcast('streaming_state', { state });
    }
  }, []);

  /**
   * Broadcast stream completion to Web UI
   */
  const broadcastDone = useCallback(() => {
    const server = getWebServer();
    if (server) {
      server.broadcast('done', {});
    }
  }, []);

  /**
   * Broadcast thought/thinking updates to Web UI
   */
  const broadcastThought = useCallback(
    (thought: { subject?: string; text?: string } | null) => {
      const server = getWebServer();
      if (server) {
        server.broadcast('thought', { thought });
      }
    },
    [],
  );

  /**
   * Send initial sync data when a web client connects
   */
  const sendInitialSync = useCallback(() => {
    const server = getWebServer();
    if (server) {
      server.sendInitialSync();
    }
  }, []);

  return {
    broadcastUserMessage,
    broadcastChunk,
    broadcastToolUpdate,
    broadcastStreamingState,
    broadcastDone,
    broadcastThought,
    sendInitialSync,
  };
}
