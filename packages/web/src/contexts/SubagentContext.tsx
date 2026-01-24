/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  createContext,
  useContext,
  useReducer,
  type ReactNode,
  type Dispatch,
} from 'react';

// Types for subagent activity
export interface SubagentActivityEntry {
  id: string;
  timestamp: string;
  type: 'TOOL_CALL_START' | 'TOOL_CALL_END' | 'THOUGHT_CHUNK' | 'ERROR';
  data: Record<string, unknown>;
}

export interface SubagentTab {
  agentId: string;
  agentName: string;
  task?: string;
  status: 'running' | 'completed' | 'error';
  activity: SubagentActivityEntry[];
  unreadCount: number;
  startTime: string;
  endTime?: string;
  result?: string;
}

export interface SubagentState {
  agents: Map<string, SubagentTab>;
  activeTabId: string | null; // null = main chat
}

// Action types
export type SubagentAction =
  | {
      type: 'SPAWN';
      payload: { agentId: string; agentName: string; task?: string };
    }
  | {
      type: 'ACTIVITY';
      payload: {
        agentId: string;
        agentName: string;
        event: {
          type: 'TOOL_CALL_START' | 'TOOL_CALL_END' | 'THOUGHT_CHUNK' | 'ERROR';
          data: Record<string, unknown>;
        };
      };
    }
  | {
      type: 'COMPLETE';
      payload: {
        agentId: string;
        status: 'completed' | 'error';
        result?: string;
      };
    }
  | { type: 'SET_ACTIVE_TAB'; tabId: string | null }
  | { type: 'CLOSE_TAB'; agentId: string }
  | { type: 'MARK_READ'; agentId: string }
  | { type: 'CLEAR_ALL' };

// Initial state
const initialState: SubagentState = {
  agents: new Map(),
  activeTabId: null,
};

// Reducer
function subagentReducer(
  state: SubagentState,
  action: SubagentAction,
): SubagentState {
  switch (action.type) {
    case 'SPAWN': {
      const { agentId, agentName, task } = action.payload;
      if (state.agents.has(agentId)) {
        return state;
      }

      const newAgents = new Map(state.agents);
      newAgents.set(agentId, {
        agentId,
        agentName,
        task,
        status: 'running',
        activity: [],
        unreadCount: 0,
        startTime: new Date().toISOString(),
      });

      return {
        ...state,
        agents: newAgents,
      };
    }

    case 'ACTIVITY': {
      const { agentId, event } = action.payload;
      const agent = state.agents.get(agentId);
      if (!agent) {
        return state;
      }

      const newAgents = new Map(state.agents);
      const activityEntry: SubagentActivityEntry = {
        id: `${agentId}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        timestamp: new Date().toISOString(),
        type: event.type,
        data: event.data,
      };

      const updatedAgent: SubagentTab = {
        ...agent,
        activity: [...agent.activity, activityEntry],
        // Only increment unread if not currently viewing this tab
        unreadCount:
          state.activeTabId === agentId
            ? agent.unreadCount
            : agent.unreadCount + 1,
      };

      newAgents.set(agentId, updatedAgent);

      return {
        ...state,
        agents: newAgents,
      };
    }

    case 'COMPLETE': {
      const { agentId, status, result } = action.payload;
      const agent = state.agents.get(agentId);
      if (!agent) {
        return state;
      }

      const newAgents = new Map(state.agents);
      const updatedAgent: SubagentTab = {
        ...agent,
        status,
        endTime: new Date().toISOString(),
        result,
        unreadCount:
          state.activeTabId === agentId
            ? agent.unreadCount
            : agent.unreadCount + 1,
      };

      newAgents.set(agentId, updatedAgent);

      return {
        ...state,
        agents: newAgents,
      };
    }

    case 'SET_ACTIVE_TAB': {
      const { tabId } = action;
      // Mark as read when switching to this tab
      if (tabId && state.agents.has(tabId)) {
        const newAgents = new Map(state.agents);
        const agent = newAgents.get(tabId)!;
        newAgents.set(tabId, { ...agent, unreadCount: 0 });
        return {
          ...state,
          activeTabId: tabId,
          agents: newAgents,
        };
      }
      return {
        ...state,
        activeTabId: tabId,
      };
    }

    case 'CLOSE_TAB': {
      const { agentId } = action;
      const newAgents = new Map(state.agents);
      newAgents.delete(agentId);

      // If closing the active tab, switch to main
      const newActiveTab =
        state.activeTabId === agentId ? null : state.activeTabId;

      return {
        ...state,
        agents: newAgents,
        activeTabId: newActiveTab,
      };
    }

    case 'MARK_READ': {
      const { agentId } = action;
      const agent = state.agents.get(agentId);
      if (!agent) {
        return state;
      }

      const newAgents = new Map(state.agents);
      newAgents.set(agentId, { ...agent, unreadCount: 0 });

      return {
        ...state,
        agents: newAgents,
      };
    }

    case 'CLEAR_ALL': {
      return {
        agents: new Map(),
        activeTabId: null,
      };
    }

    default:
      return state;
  }
}

// Context
const SubagentStateContext = createContext<SubagentState | null>(null);
const SubagentDispatchContext = createContext<Dispatch<SubagentAction> | null>(
  null,
);

// Provider
interface SubagentProviderProps {
  children: ReactNode;
}

export function SubagentProvider({ children }: SubagentProviderProps) {
  const [state, dispatch] = useReducer(subagentReducer, initialState);

  return (
    <SubagentStateContext.Provider value={state}>
      <SubagentDispatchContext.Provider value={dispatch}>
        {children}
      </SubagentDispatchContext.Provider>
    </SubagentStateContext.Provider>
  );
}

// Hooks
export function useSubagentState(): SubagentState {
  const context = useContext(SubagentStateContext);
  if (context === null) {
    throw new Error('useSubagentState must be used within a SubagentProvider');
  }
  return context;
}

export function useSubagentDispatch(): Dispatch<SubagentAction> {
  const context = useContext(SubagentDispatchContext);
  if (context === null) {
    throw new Error(
      'useSubagentDispatch must be used within a SubagentProvider',
    );
  }
  return context;
}

// Convenience hook that returns both state and dispatch
export function useSubagent() {
  return {
    state: useSubagentState(),
    dispatch: useSubagentDispatch(),
  };
}

// Selector hooks for common patterns
export function useActiveSubagents(): SubagentTab[] {
  const { agents } = useSubagentState();
  return Array.from(agents.values()).filter((a) => a.status === 'running');
}

export function useSubagentById(agentId: string | null): SubagentTab | null {
  const { agents } = useSubagentState();
  if (!agentId) return null;
  return agents.get(agentId) || null;
}

export function useHasUnreadActivity(): boolean {
  const { agents, activeTabId } = useSubagentState();
  for (const [id, agent] of agents) {
    if (id !== activeTabId && agent.unreadCount > 0) {
      return true;
    }
  }
  return false;
}

export function useTotalUnreadCount(): number {
  const { agents, activeTabId } = useSubagentState();
  let total = 0;
  for (const [id, agent] of agents) {
    if (id !== activeTabId) {
      total += agent.unreadCount;
    }
  }
  return total;
}
