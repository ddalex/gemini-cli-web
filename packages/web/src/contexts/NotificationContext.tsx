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
} from 'react';

export type NotificationSeverity = 'success' | 'error' | 'warning' | 'info';

export interface Notification {
  id: string;
  message: string;
  severity: NotificationSeverity;
  duration?: number; // ms, undefined = persistent until closed
}

interface NotificationState {
  notifications: Notification[];
}

type NotificationAction =
  | { type: 'ADD'; notification: Notification }
  | { type: 'REMOVE'; id: string }
  | { type: 'CLEAR_ALL' };

const initialState: NotificationState = {
  notifications: [],
};

function notificationReducer(
  state: NotificationState,
  action: NotificationAction,
): NotificationState {
  switch (action.type) {
    case 'ADD':
      return {
        notifications: [...state.notifications, action.notification],
      };
    case 'REMOVE':
      return {
        notifications: state.notifications.filter((n) => n.id !== action.id),
      };
    case 'CLEAR_ALL':
      return initialState;
    default:
      return state;
  }
}

interface NotificationContextValue {
  notifications: Notification[];
  showNotification: (
    message: string,
    severity?: NotificationSeverity,
    duration?: number,
  ) => void;
  removeNotification: (id: string) => void;
  clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(
  null,
);

interface NotificationProviderProps {
  children: ReactNode;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
  const [state, dispatch] = useReducer(notificationReducer, initialState);

  const showNotification = useCallback(
    (
      message: string,
      severity: NotificationSeverity = 'info',
      duration: number = 4000,
    ) => {
      const id = `notification-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      dispatch({
        type: 'ADD',
        notification: { id, message, severity, duration },
      });

      // Auto-remove after duration
      if (duration > 0) {
        setTimeout(() => {
          dispatch({ type: 'REMOVE', id });
        }, duration);
      }
    },
    [],
  );

  const removeNotification = useCallback((id: string) => {
    dispatch({ type: 'REMOVE', id });
  }, []);

  const clearAll = useCallback(() => {
    dispatch({ type: 'CLEAR_ALL' });
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        notifications: state.notifications,
        showNotification,
        removeNotification,
        clearAll,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      'useNotifications must be used within a NotificationProvider',
    );
  }
  return context;
}
