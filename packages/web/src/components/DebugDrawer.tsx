/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';
import {
  Box,
  Drawer,
  Typography,
  IconButton,
  List,
  ListItem,
  ListItemText,
  useTheme,
} from '@mui/material';
import {
  Close as CloseIcon,
  DeleteSweep as DeleteSweepIcon,
} from '@mui/icons-material';

export interface LogEntry {
  type: 'log';
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  timestamp: string;
}

interface DebugDrawerProps {
  open: boolean;
  onClose: () => void;
  logs: LogEntry[];
  onClearLogs: () => void;
}

export function DebugDrawer({
  open,
  onClose,
  logs,
  onClearLogs,
}: DebugDrawerProps) {
  const theme = useTheme();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, open]);

  const getColorForLevel = (level: string) => {
    switch (level) {
      case 'error':
        return theme.palette.error.main;
      case 'warn':
        return theme.palette.warning.main;
      case 'debug':
        return theme.palette.text.disabled;
      default:
        return theme.palette.text.primary;
    }
  };

  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: { height: '50vh', maxHeight: '80vh' },
      }}
    >
      <Box
        sx={{
          p: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="h6">Debug Console</Typography>
        <Box>
          <IconButton onClick={onClearLogs} title="Clear Logs">
            <DeleteSweepIcon />
          </IconButton>
          <IconButton onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </Box>
      </Box>
      <List
        sx={{ flexGrow: 1, overflow: 'auto', p: 0, fontFamily: 'monospace' }}
      >
        {logs.map((log, index) => (
          <ListItem
            key={index}
            sx={{ borderBottom: '1px solid', borderColor: 'divider', py: 0.5 }}
          >
            <ListItemText
              primary={
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ minWidth: '140px' }}
                  >
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      color: getColorForLevel(log.level),
                      fontFamily: 'monospace',
                      wordBreak: 'break-word',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    [{log.level.toUpperCase()}] {log.message}
                  </Typography>
                </Box>
              }
            />
          </ListItem>
        ))}
        <div ref={endRef} />
      </List>
    </Drawer>
  );
}
