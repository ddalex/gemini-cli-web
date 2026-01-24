/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { Chip, Tooltip } from '@mui/material';
import {
  Sync as ThinkingIcon,
  Done as IdleIcon,
  Build as ExecutingIcon,
} from '@mui/icons-material';
import type { ReactElement } from 'react';

export type AgentStatus = 'idle' | 'thinking' | 'executing';

interface StatusConfig {
  label: string;
  icon: ReactElement;
  color:
    | 'default'
    | 'primary'
    | 'secondary'
    | 'error'
    | 'info'
    | 'success'
    | 'warning';
  tooltip: string;
}

const statusMapping: Record<AgentStatus, StatusConfig> = {
  idle: {
    label: 'Idle',
    icon: <IdleIcon />,
    color: 'success',
    tooltip: 'Agent is ready and awaiting input.',
  },
  thinking: {
    label: 'Thinking',
    icon: <ThinkingIcon sx={{ animation: 'spin 2s linear infinite' }} />,
    color: 'info',
    tooltip: 'Agent is processing your request.',
  },
  executing: {
    label: 'Executing Tool',
    icon: <ExecutingIcon />,
    color: 'warning',
    tooltip: 'Agent is executing a tool.',
  },
};

interface AgentStatusIndicatorProps {
  status: AgentStatus;
}

export function AgentStatusIndicator({ status }: AgentStatusIndicatorProps) {
  const { label, icon, color, tooltip } =
    statusMapping[status] || statusMapping.idle;

  return (
    <Tooltip title={tooltip}>
      <Chip
        icon={icon}
        label={label}
        size="small"
        variant="outlined"
        color={color}
        sx={{
          color: 'inherit',
          borderColor: 'rgba(255, 255, 255, 0.3)',
          '@keyframes spin': {
            '0%': {
              transform: 'rotate(0deg)',
            },
            '100%': {
              transform: 'rotate(360deg)',
            },
          },
        }}
      />
    </Tooltip>
  );
}
