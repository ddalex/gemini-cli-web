/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Typography,
  Box,
  CircularProgress,
  Chip,
  Divider,
  Alert,
} from '@mui/material';
import {
  Delete as DeleteIcon,
  Refresh as RefreshIcon,
  History as HistoryIcon,
} from '@mui/icons-material';

interface Session {
  id: string;
  displayName: string;
  firstUserMessage: string;
  messageCount: number;
  startTime: string;
  lastUpdated: string;
  relativeTime: string;
  isCurrentSession: boolean;
  index: number;
  summary?: string;
}

interface SessionBrowserProps {
  open: boolean;
  onClose: () => void;
  onSessionResume: (messages: Array<{ role: string; content: string }>) => void;
}

export function SessionBrowser({
  open,
  onClose,
  onSessionResume,
}: SessionBrowserProps) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resuming, setResuming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/sessions');
      if (!res.ok) {
        throw new Error(`Failed to fetch sessions: ${res.statusText}`);
      }
      const data = await res.json();
      setSessions(data.sessions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void fetchSessions();
    }
  }, [open, fetchSessions]);

  const handleResume = async (sessionId: string) => {
    setResuming(sessionId);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/resume`, {
        method: 'POST',
      });
      if (!res.ok) {
        throw new Error(`Failed to resume session: ${res.statusText}`);
      }
      const data = await res.json();

      // Convert session messages to chat format
      const messages = data.messages.map(
        (msg: { type: string; content: string }) => ({
          role: msg.type === 'user' ? 'user' : 'model',
          content: msg.content,
        }),
      );

      onSessionResume(messages);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resume session');
    } finally {
      setResuming(null);
    }
  };

  const handleDelete = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this session?')) {
      return;
    }

    setDeleting(sessionId);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(
          data.error || `Failed to delete session: ${res.statusText}`,
        );
      }
      // Remove from list
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete session');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <HistoryIcon />
          <Typography variant="h6" component="span">
            Session History
          </Typography>
          <Box sx={{ flexGrow: 1 }} />
          <IconButton onClick={fetchSessions} disabled={loading} size="small">
            <RefreshIcon />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {loading ? (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              py: 4,
            }}
          >
            <CircularProgress />
          </Box>
        ) : sessions.length === 0 ? (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <Typography color="text.secondary">
              No saved sessions found for this project.
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Sessions are automatically saved when you chat.
            </Typography>
          </Box>
        ) : (
          <List sx={{ width: '100%' }}>
            {sessions
              .slice()
              .reverse()
              .map((session, idx) => (
                <Box key={session.id}>
                  {idx > 0 && <Divider />}
                  <ListItem disablePadding>
                    <ListItemButton
                      onClick={() => handleResume(session.id)}
                      disabled={
                        resuming === session.id || session.isCurrentSession
                      }
                    >
                      <ListItemText
                        primary={
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 1,
                            }}
                          >
                            <Typography
                              variant="body1"
                              sx={{
                                fontWeight: session.isCurrentSession
                                  ? 'bold'
                                  : 'normal',
                                maxWidth: '70%',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {session.displayName}
                            </Typography>
                            {session.isCurrentSession && (
                              <Chip
                                label="Current"
                                size="small"
                                color="primary"
                                variant="outlined"
                              />
                            )}
                          </Box>
                        }
                        secondary={
                          <Box
                            component="span"
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 1,
                              mt: 0.5,
                            }}
                          >
                            <Typography
                              component="span"
                              variant="body2"
                              color="text.secondary"
                            >
                              {session.relativeTime}
                            </Typography>
                            <Typography
                              component="span"
                              variant="body2"
                              color="text.secondary"
                            >
                              &bull;
                            </Typography>
                            <Typography
                              component="span"
                              variant="body2"
                              color="text.secondary"
                            >
                              {session.messageCount} messages
                            </Typography>
                          </Box>
                        }
                      />
                      <ListItemSecondaryAction>
                        {resuming === session.id ? (
                          <CircularProgress size={20} />
                        ) : (
                          <IconButton
                            edge="end"
                            onClick={(e) => handleDelete(session.id, e)}
                            disabled={
                              session.isCurrentSession ||
                              deleting === session.id
                            }
                            size="small"
                          >
                            {deleting === session.id ? (
                              <CircularProgress size={20} />
                            ) : (
                              <DeleteIcon />
                            )}
                          </IconButton>
                        )}
                      </ListItemSecondaryAction>
                    </ListItemButton>
                  </ListItem>
                </Box>
              ))}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
