/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Box,
  Typography,
  Paper,
  Chip,
  CircularProgress,
  alpha,
  Collapse,
} from '@mui/material';
import {
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
  Schedule as ScheduleIcon,
  PlayCircleFilled as PlayCircleFilledIcon,
  QuestionMark as QuestionMarkIcon,
  Cancel as CancelIcon,
  Build as ToolIcon,
  ExpandMore as ExpandMoreIcon,
} from '@mui/icons-material';
import { useState } from 'react';

export interface ToolCall {
  status: string;
  request: {
    callId: string;
    name: string;
    args: Record<string, unknown>;
  };
  confirmationDetails?: {
    fileDiff?: string;
  };
}

interface ToolActivityProps {
  toolCalls: ToolCall[];
}

interface StatusConfig {
  icon: React.ReactNode;
  color: string;
  text: string;
  bgAlpha: number;
}

function getStatusConfig(status: string): StatusConfig {
  switch (status) {
    case 'success':
      return {
        icon: <CheckCircleIcon sx={{ fontSize: 18 }} />,
        color: '#A6E3A1',
        text: 'Completed',
        bgAlpha: 0.1,
      };
    case 'error':
      return {
        icon: <ErrorIcon sx={{ fontSize: 18 }} />,
        color: '#F38BA8',
        text: 'Failed',
        bgAlpha: 0.1,
      };
    case 'cancelled':
      return {
        icon: <CancelIcon sx={{ fontSize: 18 }} />,
        color: '#6C7086',
        text: 'Cancelled',
        bgAlpha: 0.08,
      };
    case 'executing':
      return {
        icon: <CircularProgress size={16} sx={{ color: '#89DCEB' }} />,
        color: '#89DCEB',
        text: 'Running',
        bgAlpha: 0.12,
      };
    case 'awaiting_approval':
      return {
        icon: <QuestionMarkIcon sx={{ fontSize: 18 }} />,
        color: '#FAB387',
        text: 'Awaiting Approval',
        bgAlpha: 0.12,
      };
    case 'scheduled':
      return {
        icon: <ScheduleIcon sx={{ fontSize: 18 }} />,
        color: '#A6ADC8',
        text: 'Queued',
        bgAlpha: 0.06,
      };
    case 'validating':
      return {
        icon: <PlayCircleFilledIcon sx={{ fontSize: 18 }} />,
        color: '#B4BEFE',
        text: 'Validating',
        bgAlpha: 0.1,
      };
    default:
      return {
        icon: <ScheduleIcon sx={{ fontSize: 18 }} />,
        color: '#6C7086',
        text: status,
        bgAlpha: 0.05,
      };
  }
}

function ToolCallItem({ call }: { call: ToolCall }) {
  const [expanded, setExpanded] = useState(false);
  const config = getStatusConfig(call.status);
  const argsStr = JSON.stringify(call.request.args, null, 2);
  const hasArgs = Object.keys(call.request.args).length > 0;

  return (
    <Box
      sx={{
        borderRadius: 1.5,
        bgcolor: alpha(config.color, config.bgAlpha),
        border: '1px solid',
        borderColor: alpha(config.color, 0.2),
        overflow: 'hidden',
        transition: 'all 0.2s ease',
        '&:hover': {
          borderColor: alpha(config.color, 0.35),
        },
      }}
    >
      {/* Header Row */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          p: 1.5,
          cursor: hasArgs ? 'pointer' : 'default',
        }}
        onClick={() => hasArgs && setExpanded(!expanded)}
      >
        {/* Status Icon */}
        <Box sx={{ color: config.color, display: 'flex' }}>{config.icon}</Box>

        {/* Tool Name */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            variant="body2"
            sx={{
              fontWeight: 600,
              color: 'text.primary',
              fontFamily: 'monospace',
            }}
          >
            {call.request.name}
          </Typography>
        </Box>

        {/* Status Chip */}
        <Chip
          label={config.text}
          size="small"
          sx={{
            height: 24,
            fontSize: '0.75rem',
            fontWeight: 500,
            bgcolor: alpha(config.color, 0.15),
            color: config.color,
            border: '1px solid',
            borderColor: alpha(config.color, 0.3),
            '& .MuiChip-label': {
              px: 1.5,
            },
          }}
        />

        {/* Expand Icon */}
        {hasArgs && (
          <ExpandMoreIcon
            sx={{
              fontSize: 20,
              color: 'text.disabled',
              transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s ease',
            }}
          />
        )}
      </Box>

      {/* Expandable Args */}
      <Collapse in={expanded}>
        <Box
          sx={{
            px: 1.5,
            pb: 1.5,
            pt: 0,
          }}
        >
          <Box
            component="pre"
            sx={{
              m: 0,
              p: 1.5,
              bgcolor: 'rgba(0, 0, 0, 0.2)',
              borderRadius: 1,
              fontSize: '0.75rem',
              fontFamily: 'monospace',
              color: 'text.secondary',
              overflow: 'auto',
              maxHeight: 200,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {argsStr}
          </Box>
        </Box>
      </Collapse>
    </Box>
  );
}

export function ToolActivity({ toolCalls }: ToolActivityProps) {
  if (toolCalls.length === 0) return null;

  // Count active vs completed
  const activeCount = toolCalls.filter(
    (c) =>
      c.status === 'executing' ||
      c.status === 'validating' ||
      c.status === 'awaiting_approval' ||
      c.status === 'scheduled',
  ).length;

  return (
    <Paper
      elevation={0}
      sx={{
        mx: 2,
        mb: 2,
        bgcolor: '#181825',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 2,
          py: 1.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        <ToolIcon sx={{ fontSize: 18, color: 'primary.main' }} />
        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: 'text.secondary',
          }}
        >
          Tool Activity
        </Typography>
        {activeCount > 0 && (
          <Chip
            label={`${activeCount} active`}
            size="small"
            sx={{
              height: 20,
              fontSize: '0.7rem',
              bgcolor: 'rgba(137, 220, 235, 0.15)',
              color: '#89DCEB',
              '& .MuiChip-label': { px: 1 },
            }}
          />
        )}
      </Box>

      {/* Tool Calls List */}
      <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {toolCalls.map((call) => (
          <ToolCallItem key={call.request.callId} call={call} />
        ))}
      </Box>
    </Paper>
  );
}
