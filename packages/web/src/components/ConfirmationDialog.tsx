/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  DialogContentText,
  Paper,
} from '@mui/material';

interface ConfirmationDetails {
  type?: 'exec' | 'edit' | 'info' | 'mcp';
  title?: string;
  command?: string;
  fileDiff?: string;
  fileName?: string;
}

interface ConfirmationDialogProps {
  open: boolean;
  toolName: string;
  args: Record<string, unknown>;
  confirmationDetails?: ConfirmationDetails;
  onConfirm: () => void;
  onCancel: () => void;
  onAlwaysApprove: () => void;
}

export function ConfirmationDialog({
  open,
  toolName,
  args,
  confirmationDetails,
  onConfirm,
  onCancel,
  onAlwaysApprove,
}: ConfirmationDialogProps) {
  const isShellCommand =
    confirmationDetails?.type === 'exec' || toolName === 'run_shell_command';
  const isFileEdit = confirmationDetails?.type === 'edit';
  const title = confirmationDetails?.title || 'Confirm Tool Execution';
  const command =
    confirmationDetails?.command || (args as { command?: string })?.command;

  return (
    <Dialog open={open} onClose={onCancel} maxWidth="md" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {isShellCommand && command ? (
          <>
            <DialogContentText>
              The agent wants to run the following shell command:
            </DialogContentText>
            <Paper
              component="pre"
              sx={{
                p: 2,
                mt: 2,
                overflow: 'auto',
                bgcolor: '#1e1e1e',
                color: '#d4d4d4',
                fontFamily: 'monospace',
                fontSize: '0.9rem',
              }}
            >
              <code>{command}</code>
            </Paper>
          </>
        ) : (
          <>
            <DialogContentText>
              The agent wants to execute the following tool:
            </DialogContentText>
            <Box sx={{ mt: 2, mb: 2 }}>
              <Typography variant="subtitle1" fontWeight="bold">
                {toolName}
              </Typography>
              <Paper
                component="pre"
                sx={{ p: 2, mt: 1, overflow: 'auto', bgcolor: 'action.hover' }}
              >
                <code>{JSON.stringify(args, null, 2)}</code>
              </Paper>
            </Box>
          </>
        )}

        {isFileEdit && confirmationDetails?.fileName && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" color="text.secondary">
              File: {confirmationDetails.fileName}
            </Typography>
          </Box>
        )}

        {confirmationDetails?.fileDiff && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
              Proposed Changes:
            </Typography>
            <Paper
              sx={{
                p: 2,
                bgcolor: '#1e1e1e',
                color: '#d4d4d4',
                overflow: 'auto',
                maxHeight: '300px',
              }}
            >
              <pre style={{ margin: 0 }}>{confirmationDetails.fileDiff}</pre>
            </Paper>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} color="inherit">
          Deny
        </Button>
        <Button onClick={onAlwaysApprove} color="secondary">
          Always Approve
        </Button>
        <Button
          onClick={onConfirm}
          variant="contained"
          color="primary"
          autoFocus
        >
          Approve
        </Button>
      </DialogActions>
    </Dialog>
  );
}
