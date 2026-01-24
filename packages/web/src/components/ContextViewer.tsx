/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Dialog,
  DialogTitle,
  DialogContent,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
} from '@mui/material';
import { Description as DescriptionIcon } from '@mui/icons-material';

interface ContextViewerProps {
  open: boolean;
  onClose: () => void;
  contextFiles: string[];
}

export function ContextViewer({
  open,
  onClose,
  contextFiles,
}: ContextViewerProps) {
  return (
    <Dialog onClose={onClose} open={open} maxWidth="sm" fullWidth>
      <DialogTitle>Context Files</DialogTitle>
      <DialogContent>
        {contextFiles.length === 0 ? (
          <ListItemText
            primary="No context files loaded."
            secondary="Add gemini.md files to your workspace."
          />
        ) : (
          <List>
            {contextFiles.map((file) => (
              <ListItem key={file}>
                <ListItemIcon>
                  <DescriptionIcon />
                </ListItemIcon>
                <ListItemText primary={file} />
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>
    </Dialog>
  );
}
