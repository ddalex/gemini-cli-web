/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useRef, useEffect } from 'react';
import {
  Box,
  Typography,
  IconButton,
  Chip,
  Divider,
  CircularProgress,
  alpha,
  Button,
  Paper,
} from '@mui/material';
import {
  Close as CloseIcon,
  Build as ToolIcon,
  SmartToy as AgentIcon,
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
  AccessTime as TimeIcon,
  ArrowBack as BackIcon,
} from '@mui/icons-material';
import {
  useSelectedItem,
  useToolPanelDispatch,
} from '../contexts/ToolPanelContext';
import { useAutoCloseItem } from '../hooks/useAutoClose';

interface ToolDetailViewProps {
  // open prop is kept for compatibility but will be ignored as it's now a full-view
  open?: boolean;
}

export function ToolDetailView({ open: _open }: ToolDetailViewProps) {
  const item = useSelectedItem();
  const dispatch = useToolPanelDispatch();
  const { countdown } = useAutoCloseItem(item);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [item?.result, item?.error]);

  const handleClose = () => {
    dispatch({ type: 'CLOSE_DETAIL_PANEL' });
  };

  if (!item) {
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="text.secondary">No tool selected</Typography>
        <Button startIcon={<BackIcon />} onClick={handleClose} sx={{ mt: 2 }}>
          Back to Chat
        </Button>
      </Box>
    );
  }

  const isRunning = item.status === 'running';
  const isCompleted = item.status === 'completed';
  const isError = item.status === 'error';

  const getStatusIcon = () => {
    if (isRunning) {
      return <CircularProgress size={18} sx={{ color: '#89DCEB' }} />;
    }
    if (isCompleted) {
      return <CheckCircleIcon sx={{ fontSize: 18, color: '#A6E3A1' }} />;
    }
    if (isError) {
      return <ErrorIcon sx={{ fontSize: 18, color: '#F38BA8' }} />;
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

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  };

  const calculateDuration = () => {
    const start = new Date(item.startTime).getTime();
    const end = item.endTime ? new Date(item.endTime).getTime() : Date.now();
    const duration = Math.floor((end - start) / 1000);

    if (duration < 60) {
      return `${duration}s`;
    }
    const minutes = Math.floor(duration / 60);
    const seconds = duration % 60;
    return `${minutes}m ${seconds}s`;
  };

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.paper',
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          p: 2,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: alpha(statusColor, 0.05),
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Button
            startIcon={<BackIcon />}
            onClick={handleClose}
            size="small"
            sx={{ mr: 1 }}
          >
            Back
          </Button>
          <Divider orientation="vertical" flexItem />
          {item.type === 'subagent' ? (
            <AgentIcon sx={{ fontSize: 20, color: '#CBA6F7', ml: 1 }} />
          ) : (
            <ToolIcon sx={{ fontSize: 20, color: '#89B4FA', ml: 1 }} />
          )}
          <Box>
            <Typography
              variant="subtitle2"
              sx={{
                fontWeight: 600,
                fontFamily: 'monospace',
                maxWidth: { xs: 150, sm: 300, md: 500 },
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {item.name}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {item.type === 'subagent' ? 'Subagent' : 'Tool Call'}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {countdown !== undefined && countdown > 0 && (
            <Chip
              label={`Auto-closing in ${countdown}s`}
              size="small"
              variant="outlined"
              sx={{ display: { xs: 'none', sm: 'flex' } }}
            />
          )}
          <IconButton size="small" onClick={handleClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      {/* Content Area */}
      <Box sx={{ flexGrow: 1, overflow: 'auto' }}>
        <Box sx={{ p: 3, maxWidth: '1200px', mx: 'auto' }}>
          {/* Status Section */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3, mb: 4 }}>
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mb: 0.5, textTransform: 'uppercase' }}
              >
                Status
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {getStatusIcon()}
                <Chip
                  label={item.status}
                  size="small"
                  sx={{
                    textTransform: 'capitalize',
                    bgcolor: alpha(statusColor, 0.15),
                    color: statusColor,
                    border: '1px solid',
                    borderColor: alpha(statusColor, 0.3),
                    fontWeight: 'bold',
                  }}
                />
              </Box>
            </Box>

            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mb: 0.5, textTransform: 'uppercase' }}
              >
                Timeline
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Typography
                  variant="body2"
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                >
                  <TimeIcon sx={{ fontSize: 14, opacity: 0.7 }} />
                  {formatTimestamp(item.startTime)}
                  {item.endTime && ` — ${formatTimestamp(item.endTime)}`}
                </Typography>
                <Typography variant="caption" color="text.disabled">
                  Duration: {calculateDuration()}
                </Typography>
              </Box>
            </Box>

            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mb: 0.5, textTransform: 'uppercase' }}
              >
                ID
              </Typography>
              <Typography
                variant="body2"
                sx={{ fontFamily: 'monospace', opacity: 0.8 }}
              >
                {item.id}
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ mb: 4 }} />

          {/* Arguments Section */}
          {item.args && Object.keys(item.args).length > 0 && (
            <Box sx={{ mb: 4 }}>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: 'text.secondary',
                  mb: 1.5,
                }}
              >
                Input Parameters
              </Typography>
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  bgcolor: alpha('#000', 0.2),
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                }}
              >
                <Box
                  component="pre"
                  sx={{
                    m: 0,
                    fontSize: '0.85rem',
                    fontFamily: 'monospace',
                    color: 'text.primary',
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {JSON.stringify(item.args, null, 2)}
                </Box>
              </Paper>
            </Box>
          )}

          {/* Result/Error Section */}
          {(item.result || item.error || isRunning) && (
            <Box sx={{ mb: 4 }}>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: isError ? '#F38BA8' : 'text.secondary',
                  mb: 1.5,
                }}
              >
                {isError
                  ? 'Error Message'
                  : isRunning
                    ? 'Live Output'
                    : 'Execution Result'}
              </Typography>
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  bgcolor: isError
                    ? alpha('#F38BA8', 0.05)
                    : alpha('#000', 0.2),
                  border: '1px solid',
                  borderColor: isError ? alpha('#F38BA8', 0.3) : 'divider',
                  borderRadius: 1.5,
                  minHeight: 200,
                }}
              >
                <Box
                  component="pre"
                  ref={outputRef}
                  sx={{
                    m: 0,
                    fontSize: '0.85rem',
                    fontFamily: 'monospace',
                    color: isError
                      ? '#F38BA8'
                      : isRunning
                        ? '#A6E3A1'
                        : 'text.primary',
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {item.error ||
                    item.result ||
                    (isRunning ? 'Executing...' : 'Completed with no output')}
                </Box>
              </Paper>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
