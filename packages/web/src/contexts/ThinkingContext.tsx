/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useRef,
  type ReactNode,
  type Dispatch,
} from 'react';

// Types for thinking bouts
export interface ThinkingBout {
  id: string;
  subject: string;
  textChunks: string[];
  isComplete: boolean;
  startTime: number;
  lastUpdateTime: number;
}

export interface ThinkingState {
  bouts: ThinkingBout[];
  currentBoutId: string | null;
  isExpanded: boolean;
}

// Action types
export type ThinkingAction =
  | {
      type: 'ADD_THOUGHT';
      payload: { subject: string; text: string; timestamp?: number };
    }
  | { type: 'COMPLETE_CURRENT_BOUT' }
  | { type: 'SET_EXPANDED'; expanded: boolean }
  | { type: 'TOGGLE_EXPANDED' }
  | { type: 'CLEAR_ALL' }
  | { type: 'START_NEW_BOUT'; subject: string };

// Initial state
const initialState: ThinkingState = {
  bouts: [],
  currentBoutId: null,
  isExpanded: false,
};

// Gap threshold for detecting new bout (2 seconds)
const BOUT_GAP_THRESHOLD_MS = 2000;

// Helper to generate unique IDs
function generateBoutId(): string {
  return `bout-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

// Reducer
function thinkingReducer(
  state: ThinkingState,
  action: ThinkingAction,
): ThinkingState {
  switch (action.type) {
    case 'ADD_THOUGHT': {
      const { subject, text, timestamp = Date.now() } = action.payload;
      const currentBout = state.currentBoutId
        ? state.bouts.find((b) => b.id === state.currentBoutId)
        : null;

      // Determine if we need to create a new bout
      const shouldStartNewBout =
        !currentBout ||
        currentBout.isComplete ||
        currentBout.subject !== subject ||
        timestamp - currentBout.lastUpdateTime > BOUT_GAP_THRESHOLD_MS;

      if (shouldStartNewBout) {
        // Create a new bout
        const newBoutId = generateBoutId();
        const newBout: ThinkingBout = {
          id: newBoutId,
          subject,
          textChunks: [text],
          isComplete: false,
          startTime: timestamp,
          lastUpdateTime: timestamp,
        };

        // Mark previous bout as complete if it exists
        const updatedBouts = currentBout
          ? state.bouts.map((b) =>
              b.id === currentBout.id ? { ...b, isComplete: true } : b,
            )
          : state.bouts;

        return {
          ...state,
          bouts: [...updatedBouts, newBout],
          currentBoutId: newBoutId,
        };
      }

      // Append to existing bout
      return {
        ...state,
        bouts: state.bouts.map((b) =>
          b.id === state.currentBoutId
            ? {
                ...b,
                textChunks: [...b.textChunks, text],
                lastUpdateTime: timestamp,
              }
            : b,
        ),
      };
    }

    case 'COMPLETE_CURRENT_BOUT': {
      if (!state.currentBoutId) {
        return state;
      }

      return {
        ...state,
        bouts: state.bouts.map((b) =>
          b.id === state.currentBoutId ? { ...b, isComplete: true } : b,
        ),
        currentBoutId: null,
      };
    }

    case 'START_NEW_BOUT': {
      const newBoutId = generateBoutId();
      const timestamp = Date.now();
      const newBout: ThinkingBout = {
        id: newBoutId,
        subject: action.subject,
        textChunks: [],
        isComplete: false,
        startTime: timestamp,
        lastUpdateTime: timestamp,
      };

      // Mark previous bout as complete if it exists
      const updatedBouts = state.currentBoutId
        ? state.bouts.map((b) =>
            b.id === state.currentBoutId ? { ...b, isComplete: true } : b,
          )
        : state.bouts;

      return {
        ...state,
        bouts: [...updatedBouts, newBout],
        currentBoutId: newBoutId,
      };
    }

    case 'SET_EXPANDED': {
      return {
        ...state,
        isExpanded: action.expanded,
      };
    }

    case 'TOGGLE_EXPANDED': {
      return {
        ...state,
        isExpanded: !state.isExpanded,
      };
    }

    case 'CLEAR_ALL': {
      return initialState;
    }

    default:
      return state;
  }
}

// Context
const ThinkingStateContext = createContext<ThinkingState | null>(null);
const ThinkingDispatchContext = createContext<Dispatch<ThinkingAction> | null>(
  null,
);

// Provider
interface ThinkingProviderProps {
  children: ReactNode;
}

export function ThinkingProvider({ children }: ThinkingProviderProps) {
  const [state, dispatch] = useReducer(thinkingReducer, initialState);

  return (
    <ThinkingStateContext.Provider value={state}>
      <ThinkingDispatchContext.Provider value={dispatch}>
        {children}
      </ThinkingDispatchContext.Provider>
    </ThinkingStateContext.Provider>
  );
}

// Hooks
export function useThinkingState(): ThinkingState {
  const context = useContext(ThinkingStateContext);
  if (context === null) {
    throw new Error('useThinkingState must be used within a ThinkingProvider');
  }
  return context;
}

export function useThinkingDispatch(): Dispatch<ThinkingAction> {
  const context = useContext(ThinkingDispatchContext);
  if (context === null) {
    throw new Error(
      'useThinkingDispatch must be used within a ThinkingProvider',
    );
  }
  return context;
}

// Convenience hook that returns both state and dispatch
export function useThinking() {
  return {
    state: useThinkingState(),
    dispatch: useThinkingDispatch(),
  };
}

// Hook for adding thoughts with debouncing
export function useThinkingUpdater() {
  const dispatch = useThinkingDispatch();
  const lastUpdateRef = useRef<number>(0);
  const pendingTextRef = useRef<string>('');
  const flushTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const flushPendingText = useCallback(
    (subject: string) => {
      if (pendingTextRef.current) {
        dispatch({
          type: 'ADD_THOUGHT',
          payload: {
            subject,
            text: pendingTextRef.current,
            timestamp: lastUpdateRef.current,
          },
        });
        pendingTextRef.current = '';
      }
    },
    [dispatch],
  );

  const addThought = useCallback(
    (subject: string, text: string) => {
      const now = Date.now();

      // Clear any pending flush
      if (flushTimeoutRef.current) {
        clearTimeout(flushTimeoutRef.current);
      }

      // Accumulate text
      pendingTextRef.current += text;
      lastUpdateRef.current = now;

      // Debounce flush (100ms)
      flushTimeoutRef.current = setTimeout(() => {
        flushPendingText(subject);
      }, 100);
    },
    [flushPendingText],
  );

  const completeThinking = useCallback(() => {
    // Flush any pending text first
    if (flushTimeoutRef.current) {
      clearTimeout(flushTimeoutRef.current);
    }
    dispatch({ type: 'COMPLETE_CURRENT_BOUT' });
  }, [dispatch]);

  const clearThinking = useCallback(() => {
    pendingTextRef.current = '';
    if (flushTimeoutRef.current) {
      clearTimeout(flushTimeoutRef.current);
    }
    dispatch({ type: 'CLEAR_ALL' });
  }, [dispatch]);

  return {
    addThought,
    completeThinking,
    clearThinking,
  };
}

// Selector hooks
export function useCurrentBout(): ThinkingBout | null {
  const { bouts, currentBoutId } = useThinkingState();
  if (!currentBoutId) return null;
  return bouts.find((b) => b.id === currentBoutId) || null;
}

export function useAllBouts(): ThinkingBout[] {
  const { bouts } = useThinkingState();
  return bouts;
}

export function useIsThinking(): boolean {
  const { currentBoutId, bouts } = useThinkingState();
  if (!currentBoutId) return false;
  const currentBout = bouts.find((b) => b.id === currentBoutId);
  return currentBout ? !currentBout.isComplete : false;
}

// Helper to extract headline from bout
export function extractHeadline(bout: ThinkingBout, maxLength = 50): string {
  // Use subject if meaningful
  if (bout.subject && bout.subject !== 'thinking') {
    return bout.subject.length > maxLength
      ? bout.subject.substring(0, maxLength - 3) + '...'
      : bout.subject;
  }

  // Otherwise use first line of text
  const fullText = bout.textChunks.join('');
  const firstLine = fullText.split('\n')[0] || 'Thinking...';
  return firstLine.length > maxLength
    ? firstLine.substring(0, maxLength - 3) + '...'
    : firstLine;
}
