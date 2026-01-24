/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, memo } from 'react';
import {
  Box,
  Typography,
  Collapse,
  IconButton,
  CircularProgress,
  alpha,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  Psychology as PsychologyIcon,
} from '@mui/icons-material';
import type { ThinkingBout as ThinkingBoutType } from '../contexts/ThinkingContext';
import { extractHeadline } from '../contexts/ThinkingContext';

interface ThinkingBoutProps {
  bout: ThinkingBoutType;
  defaultExpanded?: boolean;
}

function ThinkingBoutComponent({ bout, defaultExpanded = false }: ThinkingBoutProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  // Memoize headline extraction to avoid recomputation during rapid streaming
  const headline = useMemo(() => extractHeadline(bout, 60), [bout.subject, bout.textChunks.length > 0 ? bout.textChunks[0] : '']);

  // Memoize full text
  const fullText = useMemo(() => bout.textChunks.join(''), [bout.textChunks]);

  const isStreaming = !bout.isComplete;

  return (
    <Box
      sx={{
        borderRadius: 1.5,
        bgcolor: alpha('#B4BEFE', 0.08),
        border: '1px solid',
        borderColor: alpha('#B4BEFE', 0.15),
        overflow: 'hidden',
        transition: 'all 0.2s ease',
        '&:hover': {
          borderColor: alpha('#B4BEFE', 0.25),
        },
      }}
    >
      {/* Header Row - Always visible */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          p: 1.5,
          cursor: 'pointer',
          userSelect: 'none',
        }}
        onClick={() => setExpanded(!expanded)}
      >
        {/* Thinking Icon */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            color: '#B4BEFE',
          }}
        >
          {isStreaming ? (
            <CircularProgress
              size={18}
              sx={{
                color: '#B4BEFE',
              }}
            />
          ) : (
            <PsychologyIcon sx={{ fontSize: 18 }} />
          )}
        </Box>

        {/* Headline */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            variant="body2"
            sx={{
              fontWeight: 500,
              color: 'text.primary',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              fontStyle: 'italic',
            }}
          >
            {headline}
            {isStreaming && !expanded && (
              <Box
                component="span"
                sx={{
                  display: 'inline-block',
                  width: 4,
                  height: 14,
                  bgcolor: '#B4BEFE',
                  ml: 0.5,
                  animation: 'blink 1s infinite',
                  '@keyframes blink': {
                    '0%, 50%': { opacity: 1 },
                    '51%, 100%': { opacity: 0 },
                  },
                }}
              />
            )}
          </Typography>
        </Box>

        {/* Label */}
        <Typography
          variant="caption"
          sx={{
            color: alpha('#B4BEFE', 0.8),
            fontWeight: 500,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            flexShrink: 0,
          }}
        >
          {isStreaming ? 'Thinking...' : 'Thought'}
        </Typography>

        {/* Expand Icon */}
        <IconButton
          size="small"
          sx={{
            p: 0.25,
            color: 'text.disabled',
            transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
          }}
        >
          <ExpandMoreIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Expandable Content */}
      <Collapse in={expanded}>
        <Box
          sx={{
            px: 1.5,
            pb: 1.5,
            pt: 0,
          }}
        >
          <Box
            sx={{
              p: 1.5,
              bgcolor: alpha('#000', 0.2),
              borderRadius: 1,
              maxHeight: 300,
              overflowY: 'auto',
            }}
          >
            <Typography
              variant="body2"
              sx={{
                fontFamily: 'monospace',
                fontSize: '0.8rem',
                color: 'text.secondary',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                lineHeight: 1.6,
              }}
            >
              {fullText}
              {isStreaming && (
                <Box
                  component="span"
                  sx={{
                    display: 'inline-block',
                    width: 6,
                    height: 14,
                    bgcolor: '#B4BEFE',
                    ml: 0.5,
                    verticalAlign: 'middle',
                    animation: 'blink 1s infinite',
                    '@keyframes blink': {
                      '0%, 50%': { opacity: 1 },
                      '51%, 100%': { opacity: 0 },
                    },
                  }}
                />
              )}
            </Typography>
          </Box>
        </Box>
      </Collapse>
    </Box>
  );
}

// Memoize to prevent unnecessary re-renders during rapid streaming
export const ThinkingBout = memo(ThinkingBoutComponent);
