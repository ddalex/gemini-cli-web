/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, useRef, useCallback } from 'react';
import {
  useToolPanelState,
  useToolPanelDispatch,
  type ToolPanelItem,
} from '../contexts/ToolPanelContext';

interface AutoCloseState {
  countdowns: Map<string, number>; // item id -> seconds remaining
}

/**
 * Hook for managing auto-close timers for tool panel items.
 * Automatically removes items after their auto-close time expires.
 * Pauses timer when an item is selected.
 */
export function useAutoClose(): AutoCloseState {
  const { items, selectedItemId } = useToolPanelState();
  const dispatch = useToolPanelDispatch();
  const [countdowns, setCountdowns] = useState<Map<string, number>>(new Map());
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Update countdowns every second
  useEffect(() => {
    const updateCountdowns = () => {
      const now = Date.now();
      const newCountdowns = new Map<string, number>();
      const itemsToRemove: string[] = [];

      for (const [id, item] of items.entries()) {
        // Skip if item is selected (timer paused) or still running
        if (id === selectedItemId || item.status === 'running') {
          continue;
        }

        if (item.autoCloseAt) {
          const remaining = Math.max(0, Math.ceil((item.autoCloseAt - now) / 1000));

          if (remaining <= 0) {
            // Item should be removed
            itemsToRemove.push(id);
          } else {
            newCountdowns.set(id, remaining);
          }
        }
      }

      // Remove expired items
      for (const id of itemsToRemove) {
        dispatch({ type: 'REMOVE_ITEM', id });
      }

      setCountdowns(newCountdowns);
    };

    // Initial update
    updateCountdowns();

    // Set up interval
    intervalRef.current = setInterval(updateCountdowns, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [items, selectedItemId, dispatch]);

  return { countdowns };
}

/**
 * Hook for getting the countdown for a specific item.
 */
export function useItemCountdown(itemId: string): number | undefined {
  const { countdowns } = useAutoClose();
  return countdowns.get(itemId);
}

/**
 * Hook for managing a single item's auto-close timer.
 */
export function useAutoCloseItem(item: ToolPanelItem | null) {
  const dispatch = useToolPanelDispatch();
  const { selectedItemId } = useToolPanelState();
  const [countdown, setCountdown] = useState<number | undefined>(undefined);

  // Update countdown for this specific item
  useEffect(() => {
    if (!item || item.status === 'running' || item.id === selectedItemId) {
      setCountdown(undefined);
      return;
    }

    if (!item.autoCloseAt) {
      setCountdown(undefined);
      return;
    }

    const updateCountdown = () => {
      const now = Date.now();
      const remaining = Math.max(0, Math.ceil((item.autoCloseAt! - now) / 1000));

      if (remaining <= 0) {
        dispatch({ type: 'REMOVE_ITEM', id: item.id });
        setCountdown(undefined);
      } else {
        setCountdown(remaining);
      }
    };

    // Initial update
    updateCountdown();

    // Set up interval
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [item, selectedItemId, dispatch]);

  const pauseTimer = useCallback(() => {
    if (item) {
      dispatch({ type: 'PAUSE_AUTO_CLOSE', payload: { id: item.id } });
    }
  }, [item, dispatch]);

  const resumeTimer = useCallback(() => {
    if (item) {
      dispatch({ type: 'RESUME_AUTO_CLOSE', payload: { id: item.id } });
    }
  }, [item, dispatch]);

  return {
    countdown,
    pauseTimer,
    resumeTimer,
  };
}
