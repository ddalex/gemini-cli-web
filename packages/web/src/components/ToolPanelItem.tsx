/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { memo } from 'react';
import {
  Box,
  Typography,
  ListItemButton,
  Chip,
  CircularProgress,
  alpha,
  Tooltip,
} from '@mui/material';
import {
  Build as ToolIcon,
  SmartToy as AgentIcon,
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
} from '@mui/icons-material';
import type { ToolPanelItem as ToolPanelItemType } from '../contexts/ToolPanelContext';

interface ToolPanelItemProps {
  item: ToolPanelItemType;
  selected: boolean;
  onClick: () => void;
  countdown?: number; // Seconds remaining until auto-close
}

function ToolPanelItemComponent({
  item,
  selected,
  onClick,
  countdown,
}: ToolPanelItemProps) {
  const isRunning = item.status === 'running';
  const isCompleted = item.status === 'completed';
  const isError = item.status === 'error';

  const getStatusIcon = () => {
    if (isRunning) {
      return <CircularProgress size={14} sx={{ color: '#89DCEB' }} />;
    }
    if (isCompleted) {
      return <CheckCircleIcon sx={{ fontSize: 14, color: '#A6E3A1' }} />;
    }
    if (isError) {
      return <ErrorIcon sx={{ fontSize: 14, color: '#F38BA8' }} />;
    }
    return null;
  };

  const getStatusColor = () => {
    if (isRunning) return '#89DCEB';
    if (isCompleted) return '#A6E3A1';
    if (isError) return '#F38BA8';
    return '#6C7086';
  };

  const statusColor = getStatusColor();

  return (
    <ListItemButton
      selected={selected}
      onClick={onClick}
      sx={{
        py: 0.75,
        px: 1.5,
        borderRadius: 1,
        mb: 0.5,
        transition: 'all 0.15s ease',
        bgcolor: selected ? alpha(statusColor, 0.12) : 'transparent',
        borderLeft: '3px solid',
        borderColor: selected ? statusColor : 'transparent',
        '&:hover': {
          bgcolor: alpha(statusColor, 0.08),
        },
        '&.Mui-selected': {
          bgcolor: alpha(statusColor, 0.12),
          '&:hover': {
            bgcolor: alpha(statusColor, 0.15),
          },
        },
      }}
    >
      {/* Icon */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          height: 24,
          mr: 1,
          color: item.type === 'subagent' ? '#CBA6F7' : '#89B4FA',
        }}
      >
        {item.type === 'subagent' ? (
          <AgentIcon sx={{ fontSize: 18 }} />
        ) : (
          <ToolIcon sx={{ fontSize: 18 }} />
        )}
      </Box>

      {/* Name and Status */}
      <Box sx={{ flex: 1, minWidth: 0, mr: 1 }}>
        <Tooltip title={item.name} placement="right" enterDelay={500}>
          <Typography
            variant="body2"
            sx={{
              fontWeight: 500,
              fontFamily: 'monospace',
              fontSize: '0.8rem',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              color: 'text.primary',
            }}
          >
            {item.name}
          </Typography>
        </Tooltip>

        {/* Show countdown if auto-close is pending */}
        {countdown !== undefined && countdown > 0 && (
          <Typography
            variant="caption"
            sx={{
              color: 'text.disabled',
              fontSize: '0.65rem',
            }}
          >
            Closes in {countdown}s
          </Typography>
        )}
      </Box>

      {/* Status Indicator */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        {getStatusIcon()}
        <Chip
          label={item.status}
          size="small"
          sx={{
            height: 18,
            fontSize: '0.6rem',
            fontWeight: 500,
            textTransform: 'capitalize',
            bgcolor: alpha(statusColor, 0.15),
            color: statusColor,
            border: '1px solid',
            borderColor: alpha(statusColor, 0.3),
            '& .MuiChip-label': {
              px: 0.75,
            },
          }}
        />
      </Box>
    </ListItemButton>
  );
}

export const ToolPanelItem = memo(ToolPanelItemComponent);
