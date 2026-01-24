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
  type ReactNode,
  type Dispatch,
} from 'react';

// Types for tool panel items
export type ToolPanelItemType = 'tool' | 'subagent';
export type ToolPanelItemStatus = 'running' | 'completed' | 'error';

export interface ToolPanelItem {
  id: string;
  type: ToolPanelItemType;
  name: string;
  status: ToolPanelItemStatus;
  startTime: string;
  endTime?: string;
  autoCloseAt?: number; // Unix timestamp when item should auto-close
  args?: Record<string, unknown>;
  result?: string;
  error?: string;
}

export interface ToolPanelState {
  items: Map<string, ToolPanelItem>;
  selectedItemId: string | null;
  detailPanelOpen: boolean;
}

// Auto-close timeout (60 seconds)
export const AUTO_CLOSE_DELAY_MS = 60000;

// Action types
export type ToolPanelAction =
  | {
      type: 'ADD_TOOL';
      payload: {
        id: string;
        name: string;
        args?: Record<string, unknown>;
      };
    }
  | {
      type: 'ADD_SUBAGENT';
      payload: {
        id: string;
        name: string;
        task?: string;
      };
    }
  | {
      type: 'UPDATE_STATUS';
      payload: {
        id: string;
        status: ToolPanelItemStatus;
        result?: string;
        error?: string;
      };
    }
  | {
      type: 'SET_AUTO_CLOSE';
      payload: {
        id: string;
        autoCloseAt: number;
      };
    }
  | {
      type: 'PAUSE_AUTO_CLOSE';
      payload: { id: string };
    }
  | {
      type: 'RESUME_AUTO_CLOSE';
      payload: { id: string };
    }
  | { type: 'REMOVE_ITEM'; id: string }
  | { type: 'SELECT_ITEM'; id: string | null }
  | { type: 'TOGGLE_DETAIL_PANEL' }
  | { type: 'OPEN_DETAIL_PANEL' }
  | { type: 'CLOSE_DETAIL_PANEL' }
  | { type: 'CLEAR_ALL' }
  | { type: 'CLEAR_COMPLETED' };

// Initial state
const initialState: ToolPanelState = {
  items: new Map(),
  selectedItemId: null,
  detailPanelOpen: false,
};

// Reducer
function toolPanelReducer(
  state: ToolPanelState,
  action: ToolPanelAction,
): ToolPanelState {
  switch (action.type) {
    case 'ADD_TOOL': {
      const { id, name, args } = action.payload;
      if (state.items.has(id)) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(id, {
        id,
        type: 'tool',
        name,
        status: 'running',
        startTime: new Date().toISOString(),
        args,
      });

      return {
        ...state,
        items: newItems,
      };
    }

    case 'ADD_SUBAGENT': {
      const { id, name, task } = action.payload;
      if (state.items.has(id)) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(id, {
        id,
        type: 'subagent',
        name,
        status: 'running',
        startTime: new Date().toISOString(),
        args: task ? { task } : undefined,
      });

      return {
        ...state,
        items: newItems,
      };
    }

    case 'UPDATE_STATUS': {
      const { id, status, result, error } = action.payload;
      const item = state.items.get(id);
      if (!item) {
        return state;
      }

      const newItems = new Map(state.items);
      const updatedItem: ToolPanelItem = {
        ...item,
        status,
        endTime:
          status === 'completed' || status === 'error'
            ? new Date().toISOString()
            : item.endTime,
        result,
        error,
        // Set auto-close timer when completed or errored
        autoCloseAt:
          status === 'completed' || status === 'error'
            ? Date.now() + AUTO_CLOSE_DELAY_MS
            : item.autoCloseAt,
      };
      newItems.set(id, updatedItem);

      return {
        ...state,
        items: newItems,
      };
    }

    case 'SET_AUTO_CLOSE': {
      const { id, autoCloseAt } = action.payload;
      const item = state.items.get(id);
      if (!item) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(id, { ...item, autoCloseAt });

      return {
        ...state,
        items: newItems,
      };
    }

    case 'PAUSE_AUTO_CLOSE': {
      const { id } = action.payload;
      const item = state.items.get(id);
      if (!item) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(id, { ...item, autoCloseAt: undefined });

      return {
        ...state,
        items: newItems,
      };
    }

    case 'RESUME_AUTO_CLOSE': {
      const { id } = action.payload;
      const item = state.items.get(id);
      if (!item || item.status === 'running') {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(id, {
        ...item,
        autoCloseAt: Date.now() + AUTO_CLOSE_DELAY_MS,
      });

      return {
        ...state,
        items: newItems,
      };
    }

    case 'REMOVE_ITEM': {
      const { id } = action;
      if (!state.items.has(id)) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.delete(id);

      // If removing the selected item, close detail panel
      const newSelectedId = state.selectedItemId === id ? null : state.selectedItemId;
      const detailPanelOpen = newSelectedId !== null ? state.detailPanelOpen : false;

      return {
        ...state,
        items: newItems,
        selectedItemId: newSelectedId,
        detailPanelOpen,
      };
    }

    case 'SELECT_ITEM': {
      const { id } = action;
      // Pause auto-close when item is selected
      if (id && state.items.has(id)) {
        const item = state.items.get(id)!;
        if (item.autoCloseAt) {
          const newItems = new Map(state.items);
          newItems.set(id, { ...item, autoCloseAt: undefined });
          return {
            ...state,
            items: newItems,
            selectedItemId: id,
            detailPanelOpen: true,
          };
        }
      }

      return {
        ...state,
        selectedItemId: id,
        detailPanelOpen: id !== null,
      };
    }

    case 'TOGGLE_DETAIL_PANEL': {
      return {
        ...state,
        detailPanelOpen: !state.detailPanelOpen,
      };
    }

    case 'OPEN_DETAIL_PANEL': {
      return {
        ...state,
        detailPanelOpen: true,
      };
    }

    case 'CLOSE_DETAIL_PANEL': {
      // Resume auto-close for the deselected item if applicable
      if (state.selectedItemId) {
        const item = state.items.get(state.selectedItemId);
        if (item && (item.status === 'completed' || item.status === 'error')) {
          const newItems = new Map(state.items);
          newItems.set(state.selectedItemId, {
            ...item,
            autoCloseAt: Date.now() + AUTO_CLOSE_DELAY_MS,
          });
          return {
            ...state,
            items: newItems,
            selectedItemId: null,
            detailPanelOpen: false,
          };
        }
      }

      return {
        ...state,
        selectedItemId: null,
        detailPanelOpen: false,
      };
    }

    case 'CLEAR_ALL': {
      return initialState;
    }

    case 'CLEAR_COMPLETED': {
      const newItems = new Map(
        Array.from(state.items.entries()).filter(
          ([, item]) => item.status === 'running',
        ),
      );

      const newSelectedId =
        state.selectedItemId && newItems.has(state.selectedItemId)
          ? state.selectedItemId
          : null;

      return {
        ...state,
        items: newItems,
        selectedItemId: newSelectedId,
        detailPanelOpen: newSelectedId !== null,
      };
    }

    default:
      return state;
  }
}

// Context
const ToolPanelStateContext = createContext<ToolPanelState | null>(null);
const ToolPanelDispatchContext =
  createContext<Dispatch<ToolPanelAction> | null>(null);

// Provider
interface ToolPanelProviderProps {
  children: ReactNode;
}

export function ToolPanelProvider({ children }: ToolPanelProviderProps) {
  const [state, dispatch] = useReducer(toolPanelReducer, initialState);

  return (
    <ToolPanelStateContext.Provider value={state}>
      <ToolPanelDispatchContext.Provider value={dispatch}>
        {children}
      </ToolPanelDispatchContext.Provider>
    </ToolPanelStateContext.Provider>
  );
}

// Hooks
export function useToolPanelState(): ToolPanelState {
  const context = useContext(ToolPanelStateContext);
  if (context === null) {
    throw new Error(
      'useToolPanelState must be used within a ToolPanelProvider',
    );
  }
  return context;
}

export function useToolPanelDispatch(): Dispatch<ToolPanelAction> {
  const context = useContext(ToolPanelDispatchContext);
  if (context === null) {
    throw new Error(
      'useToolPanelDispatch must be used within a ToolPanelProvider',
    );
  }
  return context;
}

// Convenience hook that returns both state and dispatch
export function useToolPanel() {
  return {
    state: useToolPanelState(),
    dispatch: useToolPanelDispatch(),
  };
}

// Selector hooks
export function useToolPanelItems(): ToolPanelItem[] {
  const { items } = useToolPanelState();
  return Array.from(items.values());
}

export function useActiveTools(): ToolPanelItem[] {
  const { items } = useToolPanelState();
  return Array.from(items.values()).filter(
    (item) => item.type === 'tool' && item.status === 'running',
  );
}

export function useActiveSubagents(): ToolPanelItem[] {
  const { items } = useToolPanelState();
  return Array.from(items.values()).filter(
    (item) => item.type === 'subagent' && item.status === 'running',
  );
}

export function useSelectedItem(): ToolPanelItem | null {
  const { items, selectedItemId } = useToolPanelState();
  if (!selectedItemId) return null;
  return items.get(selectedItemId) || null;
}

export function useItemById(id: string | null): ToolPanelItem | null {
  const { items } = useToolPanelState();
  if (!id) return null;
  return items.get(id) || null;
}

export function useHasActiveItems(): boolean {
  const { items } = useToolPanelState();
  for (const item of items.values()) {
    if (item.status === 'running') {
      return true;
    }
  }
  return false;
}

export function useItemCounts(): {
  total: number;
  running: number;
  completed: number;
  error: number;
} {
  const { items } = useToolPanelState();
  let running = 0;
  let completed = 0;
  let error = 0;

  for (const item of items.values()) {
    switch (item.status) {
      case 'running':
        running++;
        break;
      case 'completed':
        completed++;
        break;
      case 'error':
        error++;
        break;
    }
  }

  return {
    total: items.size,
    running,
    completed,
    error,
  };
}

// Helper hook for managing tool panel from WebSocket messages
export function useToolPanelUpdater() {
  const dispatch = useToolPanelDispatch();

  const addTool = useCallback(
    (id: string, name: string, args?: Record<string, unknown>) => {
      dispatch({
        type: 'ADD_TOOL',
        payload: { id, name, args },
      });
    },
    [dispatch],
  );

  const addSubagent = useCallback(
    (id: string, name: string, task?: string) => {
      dispatch({
        type: 'ADD_SUBAGENT',
        payload: { id, name, task },
      });
    },
    [dispatch],
  );

  const updateStatus = useCallback(
    (
      id: string,
      status: ToolPanelItemStatus,
      result?: string,
      error?: string,
    ) => {
      dispatch({
        type: 'UPDATE_STATUS',
        payload: { id, status, result, error },
      });
    },
    [dispatch],
  );

  const removeItem = useCallback(
    (id: string) => {
      dispatch({ type: 'REMOVE_ITEM', id });
    },
    [dispatch],
  );

  const selectItem = useCallback(
    (id: string | null) => {
      dispatch({ type: 'SELECT_ITEM', id });
    },
    [dispatch],
  );

  const clearAll = useCallback(() => {
    dispatch({ type: 'CLEAR_ALL' });
  }, [dispatch]);

  const clearCompleted = useCallback(() => {
    dispatch({ type: 'CLEAR_COMPLETED' });
  }, [dispatch]);

  return {
    addTool,
    addSubagent,
    updateStatus,
    removeItem,
    selectItem,
    clearAll,
    clearCompleted,
  };
}
