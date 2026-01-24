/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { memo } from 'react';
import { Box, IconButton, Tooltip, Typography, alpha } from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';
import type { AttachedImage } from '../hooks/useImageUpload';

interface ImageAttachmentProps {
  image: AttachedImage;
  onRemove: (id: string) => void;
}

function ImageAttachmentComponent({ image, onRemove }: ImageAttachmentProps) {
  const fileName = image.file.name;
  const truncatedName =
    fileName.length > 15 ? fileName.substring(0, 12) + '...' : fileName;

  return (
    <Box
      sx={{
        position: 'relative',
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        p: 0.5,
        borderRadius: 1,
        bgcolor: alpha('#89B4FA', 0.1),
        border: '1px solid',
        borderColor: alpha('#89B4FA', 0.2),
        transition: 'all 0.15s ease',
        '&:hover': {
          borderColor: alpha('#89B4FA', 0.4),
          '& .remove-button': {
            opacity: 1,
          },
        },
      }}
    >
      {/* Image Preview */}
      <Box
        sx={{
          width: 64,
          height: 64,
          borderRadius: 0.5,
          overflow: 'hidden',
          bgcolor: '#000',
        }}
      >
        <img
          src={image.previewUrl}
          alt={fileName}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      </Box>

      {/* File Name */}
      <Tooltip title={fileName}>
        <Typography
          variant="caption"
          sx={{
            mt: 0.5,
            maxWidth: 64,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontSize: '0.65rem',
            color: 'text.secondary',
          }}
        >
          {truncatedName}
        </Typography>
      </Tooltip>

      {/* Remove Button */}
      <IconButton
        className="remove-button"
        size="small"
        onClick={() => onRemove(image.id)}
        sx={{
          position: 'absolute',
          top: -6,
          right: -6,
          width: 18,
          height: 18,
          bgcolor: 'error.main',
          color: 'white',
          opacity: 0,
          transition: 'opacity 0.15s ease',
          '&:hover': {
            bgcolor: 'error.dark',
          },
          '& svg': {
            fontSize: 12,
          },
        }}
      >
        <CloseIcon />
      </IconButton>
    </Box>
  );
}

export const ImageAttachment = memo(ImageAttachmentComponent);

interface ImageAttachmentListProps {
  images: AttachedImage[];
  onRemove: (id: string) => void;
}

function ImageAttachmentListComponent({ images, onRemove }: ImageAttachmentListProps) {
  if (images.length === 0) {
    return null;
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 1,
        p: 1,
        mb: 1,
        borderRadius: 1,
        bgcolor: alpha('#89B4FA', 0.05),
        border: '1px dashed',
        borderColor: alpha('#89B4FA', 0.2),
      }}
    >
      {images.map((image) => (
        <ImageAttachment key={image.id} image={image} onRemove={onRemove} />
      ))}
    </Box>
  );
}

export const ImageAttachmentList = memo(ImageAttachmentListComponent);
