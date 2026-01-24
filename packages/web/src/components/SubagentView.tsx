/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { Box, Typography, Paper, Chip, Button, Divider } from '@mui/material';
import {
  ArrowBack as BackIcon,
  CheckCircle as CheckIcon,
  Error as ErrorIcon,
  HourglassTop as RunningIcon,
} from '@mui/icons-material';
import {
  useSubagentDispatch,
  useSubagentById,
  type SubagentTab,
  type SubagentActivityEntry,
} from '../contexts/SubagentContext';

interface SubagentViewProps {
  agentId: string;
}

export function SubagentView({ agentId }: SubagentViewProps) {
  const agent = useSubagentById(agentId);
  const dispatch = useSubagentDispatch();

  if (!agent) {
    return (
      <Box sx={{ p: 2, textAlign: 'center' }}>
        <Typography color="text.secondary">Agent not found</Typography>
        <Button
          startIcon={<BackIcon />}
          onClick={() => dispatch({ type: 'SET_ACTIVE_TAB', tabId: null })}
          sx={{ mt: 2 }}
        >
          Back to Main Chat
        </Button>
      </Box>
    );
  }

  const getStatusIcon = (status: SubagentTab['status']) => {
    switch (status) {
      case 'running':
        return <RunningIcon color="info" />;
      case 'completed':
        return <CheckIcon color="success" />;
      case 'error':
        return <ErrorIcon color="error" />;
      default:
        return null;
    }
  };

  const getStatusColor = (
    status: SubagentTab['status'],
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

  const formatActivityType = (type: SubagentActivityEntry['type']): string => {
    switch (type) {
      case 'TOOL_CALL_START':
        return 'Tool Started';
      case 'TOOL_CALL_END':
        return 'Tool Completed';
      case 'THOUGHT_CHUNK':
        return 'Thinking';
      case 'ERROR':
        return 'Error';
      default:
        return type;
    }
  };

  const formatTime = (timestamp: string): string => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  };

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Paper
        elevation={0}
        sx={{
          p: 2,
          borderBottom: 1,
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
        }}
      >
        <Button
          startIcon={<BackIcon />}
          onClick={() => dispatch({ type: 'SET_ACTIVE_TAB', tabId: null })}
          size="small"
        >
          Main Chat
        </Button>

        <Divider orientation="vertical" flexItem />

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {getStatusIcon(agent.status)}
          <Typography variant="h6">{agent.agentName}</Typography>
          <Chip
            size="small"
            label={agent.status}
            color={getStatusColor(agent.status)}
          />
        </Box>

        <Box sx={{ flexGrow: 1 }} />

        <Typography variant="body2" color="text.secondary">
          Started: {formatTime(agent.startTime)}
          {agent.endTime && ` | Ended: ${formatTime(agent.endTime)}`}
        </Typography>
      </Paper>

      {/* Task */}
      {agent.task && (
        <Paper
          elevation={0}
          sx={{
            p: 2,
            bgcolor: 'action.hover',
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Task
          </Typography>
          <Typography variant="body2">{agent.task}</Typography>
        </Paper>
      )}

      {/* Activity Log */}
      <Box sx={{ flexGrow: 1, overflow: 'auto', p: 2 }}>
        <Typography variant="subtitle2" color="text.secondary" gutterBottom>
          Activity ({agent.activity.length})
        </Typography>

        {agent.activity.length === 0 ? (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '50%',
            }}
          >
            <Typography color="text.secondary">
              {agent.status === 'running'
                ? 'Waiting for activity...'
                : 'No activity recorded'}
            </Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {agent.activity.map((entry: SubagentActivityEntry) => (
              <Paper
                key={entry.id}
                elevation={1}
                sx={{
                  p: 1.5,
                  borderLeft: 3,
                  borderColor:
                    entry.type === 'ERROR'
                      ? 'error.main'
                      : entry.type === 'THOUGHT_CHUNK'
                        ? 'info.main'
                        : 'primary.main',
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: 0.5,
                  }}
                >
                  <Chip
                    size="small"
                    label={formatActivityType(entry.type)}
                    color={
                      entry.type === 'ERROR'
                        ? 'error'
                        : entry.type === 'THOUGHT_CHUNK'
                          ? 'info'
                          : 'default'
                    }
                    variant="outlined"
                    sx={{ height: 20, fontSize: '0.7rem' }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {formatTime(entry.timestamp)}
                  </Typography>
                </Box>
                {Object.keys(entry.data).length > 0 && (
                  <Typography
                    variant="body2"
                    component="pre"
                    sx={{
                      fontFamily: 'monospace',
                      fontSize: '0.8rem',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      m: 0,
                      mt: 0.5,
                    }}
                  >
                    {JSON.stringify(entry.data, null, 2)}
                  </Typography>
                )}
              </Paper>
            ))}
          </Box>
        )}
      </Box>

      {/* Result */}
      {agent.result && (
        <Paper
          elevation={0}
          sx={{
            p: 2,
            bgcolor:
              agent.status === 'completed' ? 'success.light' : 'error.light',
            borderTop: 1,
            borderColor: 'divider',
          }}
        >
          <Typography variant="subtitle2" gutterBottom>
            Result
          </Typography>
          <Typography variant="body2">{agent.result}</Typography>
        </Paper>
      )}
    </Box>
  );
}
