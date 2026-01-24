/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { Box, Tab, Tabs, Tooltip, Chip } from '@mui/material';
import {
  Chat as ChatIcon,
  SmartToy as AgentIcon,
  Close as CloseIcon,
  Build as ToolIcon,
} from '@mui/icons-material';
import {
  useSubagentState,
  useSubagentDispatch,
} from '../contexts/SubagentContext';
import {
  useToolPanelUpdater,
  useToolPanelItems,
  useToolPanelState,
} from '../contexts/ToolPanelContext';

interface SubagentTabsProps {
  visible: boolean;
}

export function SubagentTabs({ visible }: SubagentTabsProps) {
  const { activeTabId } = useSubagentState();
  const { selectedItemId } = useToolPanelState();
  const dispatch = useSubagentDispatch();
  const { selectItem, removeItem } = useToolPanelUpdater();
  const items = useToolPanelItems();

  // Don't show tabs if no items
  if (!visible && items.length === 0) {
    return null;
  }

  const handleTabChange = (
    _: React.SyntheticEvent,
    newValue: string | null,
  ) => {
    const tabId = newValue === 'main' ? null : newValue;
    if (tabId) {
      selectItem(tabId);
    } else {
      selectItem(null);
      dispatch({ type: 'SET_ACTIVE_TAB', tabId: null });
    }
  };

  const handleCloseTab = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    removeItem(id);
  };

  const getStatusColor = (
    status: string,
  ): 'default' | 'info' | 'success' | 'error' => {
    switch (status) {
      case 'running':
        return 'info';
      case 'completed':
        return 'success';
      case 'error':
        return 'error';
      default:
        return 'default';
    }
  };

  return (
    <Box
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <Tabs
        value={selectedItemId ?? activeTabId ?? 'main'}
        onChange={handleTabChange}
        variant="scrollable"
        scrollButtons="auto"
        sx={{
          minHeight: 40,
          flexGrow: 1,
          '& .MuiTab-root': {
            minHeight: 40,
            py: 0.5,
            px: 1.5,
          },
        }}
      >
        <Tab
          value="main"
          label={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <ChatIcon fontSize="small" />
              <span>Main Chat</span>
            </Box>
          }
          onClick={() => {
            selectItem(null);
            dispatch({ type: 'SET_ACTIVE_TAB', tabId: null });
          }}
        />

        {items.map((item) => (
          <Tab
            key={item.id}
            value={item.id}
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                {item.type === 'subagent' ? (
                  <AgentIcon fontSize="small" />
                ) : (
                  <ToolIcon fontSize="small" />
                )}
                <Tooltip title={item.name}>
                  <span
                    style={{
                      maxWidth: 120,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.name}
                  </span>
                </Tooltip>
                <Chip
                  size="small"
                  label={item.status}
                  color={getStatusColor(item.status)}
                  sx={{
                    height: 18,
                    fontSize: '0.65rem',
                    '& .MuiChip-label': { px: 0.5 },
                  }}
                />
                {item.status !== 'running' && (
                  <Box
                    component="span"
                    onClick={(e) => handleCloseTab(item.id, e)}
                    sx={{
                      ml: 0.5,
                      p: 0.25,
                      display: 'flex',
                      alignItems: 'center',
                      cursor: 'pointer',
                      borderRadius: '50%',
                      '&:hover': {
                        bgcolor: 'action.hover',
                      },
                    }}
                  >
                    <CloseIcon sx={{ fontSize: 16 }} />
                  </Box>
                )}
              </Box>
            }
          />
        ))}
      </Tabs>
    </Box>
  );
}
