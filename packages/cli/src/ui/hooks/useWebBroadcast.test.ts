/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '../../test-utils/render.js';
import { useWebBroadcast } from './useWebBroadcast.js';
import { StreamingState } from '../types.js';

// Mock getWebServer
const mockBroadcast = vi.fn();
const mockBroadcastToolUpdate = vi.fn();
const mockSendInitialSync = vi.fn();

vi.mock('../../gemini.js', () => ({
  getWebServer: vi.fn(() => null),
}));

// Import after mocking
import { getWebServer } from '../../gemini.js';

describe('useWebBroadcast', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('when no server is available', () => {
    beforeEach(() => {
      vi.mocked(getWebServer).mockReturnValue(null);
    });

    it('should not throw when broadcasting user message without server', () => {
      const { result } = renderHook(() => useWebBroadcast());

      expect(() => {
        result.current.broadcastUserMessage('test message');
      }).not.toThrow();
    });

    it('should not throw when broadcasting chunk without server', () => {
      const { result } = renderHook(() => useWebBroadcast());

      expect(() => {
        result.current.broadcastChunk('test chunk');
      }).not.toThrow();
    });

    it('should not throw when broadcasting tool update without server', () => {
      const { result } = renderHook(() => useWebBroadcast());

      expect(() => {
        result.current.broadcastToolUpdate([]);
      }).not.toThrow();
    });

    it('should not throw when broadcasting streaming state without server', () => {
      const { result } = renderHook(() => useWebBroadcast());

      expect(() => {
        result.current.broadcastStreamingState(StreamingState.Idle);
      }).not.toThrow();
    });

    it('should not throw when broadcasting done without server', () => {
      const { result } = renderHook(() => useWebBroadcast());

      expect(() => {
        result.current.broadcastDone();
      }).not.toThrow();
    });

    it('should not throw when broadcasting thought without server', () => {
      const { result } = renderHook(() => useWebBroadcast());

      expect(() => {
        result.current.broadcastThought({ subject: 'test', text: 'thinking' });
      }).not.toThrow();
    });

    it('should not throw when sending initial sync without server', () => {
      const { result } = renderHook(() => useWebBroadcast());

      expect(() => {
        result.current.sendInitialSync();
      }).not.toThrow();
    });
  });

  describe('when server is available', () => {
    const mockServer = {
      broadcast: mockBroadcast,
      broadcastToolUpdate: mockBroadcastToolUpdate,
      sendInitialSync: mockSendInitialSync,
    };

    beforeEach(() => {
      vi.mocked(getWebServer).mockReturnValue(mockServer as never);
    });

    it('should broadcast user message', () => {
      const { result } = renderHook(() => useWebBroadcast());

      result.current.broadcastUserMessage('hello world');

      expect(mockBroadcast).toHaveBeenCalledWith('user_message', {
        content: 'hello world',
      });
    });

    it('should broadcast chunk', () => {
      const { result } = renderHook(() => useWebBroadcast());

      result.current.broadcastChunk('response chunk');

      expect(mockBroadcast).toHaveBeenCalledWith('chunk', {
        content: 'response chunk',
      });
    });

    it('should broadcast tool update', () => {
      const { result } = renderHook(() => useWebBroadcast());

      const mockToolCalls = [
        {
          status: 'executing',
          request: {
            callId: 'call-1',
            name: 'read_file',
            args: { path: '/test.txt' },
          },
        },
      ] as never;

      result.current.broadcastToolUpdate(mockToolCalls);

      expect(mockBroadcastToolUpdate).toHaveBeenCalledWith(mockToolCalls);
    });

    it('should broadcast streaming state', () => {
      const { result } = renderHook(() => useWebBroadcast());

      result.current.broadcastStreamingState(StreamingState.Responding);

      expect(mockBroadcast).toHaveBeenCalledWith('streaming_state', {
        state: StreamingState.Responding,
      });
    });

    it('should broadcast done', () => {
      const { result } = renderHook(() => useWebBroadcast());

      result.current.broadcastDone();

      expect(mockBroadcast).toHaveBeenCalledWith('done', {});
    });

    it('should broadcast thought with content', () => {
      const { result } = renderHook(() => useWebBroadcast());

      const thought = { subject: 'Planning', text: 'Thinking about approach' };
      result.current.broadcastThought(thought);

      expect(mockBroadcast).toHaveBeenCalledWith('thought', { thought });
    });

    it('should broadcast null thought', () => {
      const { result } = renderHook(() => useWebBroadcast());

      result.current.broadcastThought(null);

      expect(mockBroadcast).toHaveBeenCalledWith('thought', { thought: null });
    });

    it('should send initial sync', () => {
      const { result } = renderHook(() => useWebBroadcast());

      result.current.sendInitialSync();

      expect(mockSendInitialSync).toHaveBeenCalled();
    });
  });

  describe('callback stability', () => {
    it('should return stable callbacks across renders', () => {
      const { result, rerender } = renderHook(() => useWebBroadcast());

      const firstRender = { ...result.current };

      rerender();

      expect(result.current.broadcastUserMessage).toBe(
        firstRender.broadcastUserMessage,
      );
      expect(result.current.broadcastChunk).toBe(firstRender.broadcastChunk);
      expect(result.current.broadcastToolUpdate).toBe(
        firstRender.broadcastToolUpdate,
      );
      expect(result.current.broadcastStreamingState).toBe(
        firstRender.broadcastStreamingState,
      );
      expect(result.current.broadcastDone).toBe(firstRender.broadcastDone);
      expect(result.current.broadcastThought).toBe(firstRender.broadcastThought);
      expect(result.current.sendInitialSync).toBe(firstRender.sendInitialSync);
    });
  });
});
