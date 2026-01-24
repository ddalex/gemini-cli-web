/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { memo } from 'react';
import {
  IconButton,
  Tooltip,
  Badge,
  CircularProgress,
  alpha,
} from '@mui/material';
import { Image as ImageIcon } from '@mui/icons-material';

interface ImageUploadButtonProps {
  onClick: () => void;
  disabled?: boolean;
  imageCount?: number;
  isProcessing?: boolean;
  canAddMore?: boolean;
  visible?: boolean;
}

function ImageUploadButtonComponent({
  onClick,
  disabled = false,
  imageCount = 0,
  isProcessing = false,
  canAddMore = true,
  visible = true,
}: ImageUploadButtonProps) {
  if (!visible) {
    return null;
  }

  const tooltipTitle = isProcessing
    ? 'Processing image...'
    : !canAddMore
      ? 'Maximum images reached'
      : imageCount > 0
        ? `${imageCount} image(s) attached. Click to add more.`
        : 'Attach image (or paste from clipboard)';

  return (
    <Tooltip title={tooltipTitle}>
      <span>
        <IconButton
          onClick={onClick}
          disabled={disabled || isProcessing || !canAddMore}
          size="small"
          sx={{
            color: imageCount > 0 ? 'primary.main' : 'text.secondary',
            '&:hover': {
              bgcolor: alpha('#89B4FA', 0.1),
            },
            '&.Mui-disabled': {
              color: 'text.disabled',
            },
          }}
        >
          {isProcessing ? (
            <CircularProgress size={20} />
          ) : (
            <Badge
              badgeContent={imageCount}
              color="primary"
              invisible={imageCount === 0}
              sx={{
                '& .MuiBadge-badge': {
                  fontSize: '0.6rem',
                  height: 16,
                  minWidth: 16,
                },
              }}
            >
              <ImageIcon />
            </Badge>
          )}
        </IconButton>
      </span>
    </Tooltip>
  );
}

export const ImageUploadButton = memo(ImageUploadButtonComponent);
