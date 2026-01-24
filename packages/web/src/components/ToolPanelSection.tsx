/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Box,
  Typography,
  List,
  Chip,
  IconButton,
  Tooltip,
  alpha,
} from '@mui/material';
import {
  ClearAll as ClearAllIcon,
  Build as ToolIcon,
} from '@mui/icons-material';
import { ToolPanelItem } from './ToolPanelItem';
import {
  useToolPanelItems,
  useToolPanelDispatch,
  useItemCounts,
  useToolPanelState,
} from '../contexts/ToolPanelContext';
import { useAutoClose } from '../hooks/useAutoClose';

export function ToolPanelSection() {
  const items = useToolPanelItems();
  const { selectedItemId } = useToolPanelState();
  const dispatch = useToolPanelDispatch();
  const { running, completed, error } = useItemCounts();
  const { countdowns } = useAutoClose();

  // Don't render if no items
  if (items.length === 0) {
    return null;
  }

  // Sort items: running first, then by start time (newest first)
  const sortedItems = [...items].sort((a, b) => {
    // Running items first
    if (a.status === 'running' && b.status !== 'running') return -1;
    if (b.status === 'running' && a.status !== 'running') return 1;

    // Then by start time (newest first)
    return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
  });

  const handleItemClick = (itemId: string) => {
    dispatch({ type: 'SELECT_ITEM', id: itemId });
  };

  const handleClearCompleted = () => {
    dispatch({ type: 'CLEAR_COMPLETED' });
  };

  return (
    <Box sx={{ py: 1 }}>
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2,
          py: 0.5,
          mb: 0.5,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ToolIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'text.secondary',
            }}
          >
            Active Tools
          </Typography>
        </Box>

        {/* Status chips */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          {running > 0 && (
            <Chip
              label={running}
              size="small"
              sx={{
                height: 18,
                fontSize: '0.6rem',
                bgcolor: alpha('#89DCEB', 0.15),
                color: '#89DCEB',
                '& .MuiChip-label': { px: 0.5 },
              }}
            />
          )}
          {(completed > 0 || error > 0) && (
            <Tooltip title="Clear completed">
              <IconButton
                size="small"
                onClick={handleClearCompleted}
                sx={{
                  p: 0.25,
                  color: 'text.disabled',
                  '&:hover': {
                    color: 'text.secondary',
                  },
                }}
              >
                <ClearAllIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Box>

      {/* Items List */}
      <List dense disablePadding sx={{ px: 1 }}>
        {sortedItems.map((item) => (
          <ToolPanelItem
            key={item.id}
            item={item}
            selected={item.id === selectedItemId}
            onClick={() => handleItemClick(item.id)}
            countdown={countdowns.get(item.id)}
          />
        ))}
      </List>
    </Box>
  );
}
