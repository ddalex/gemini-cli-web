/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { Box, Typography, Divider, alpha } from '@mui/material';
import { Psychology as PsychologyIcon } from '@mui/icons-material';
import { ThinkingBout } from './ThinkingBout';
import { useAllBouts, useIsThinking } from '../contexts/ThinkingContext';

interface ThinkingPanelProps {
  maxBoutsToShow?: number;
}

export function ThinkingPanel({ maxBoutsToShow = 5 }: ThinkingPanelProps) {
  const bouts = useAllBouts();
  const isThinking = useIsThinking();

  // Don't render if no bouts
  if (bouts.length === 0) {
    return null;
  }

  // Show most recent bouts, limited by maxBoutsToShow
  const boutsToDisplay = bouts.slice(-maxBoutsToShow);
  const hiddenCount = bouts.length - boutsToDisplay.length;

  return (
    <Box
      sx={{
        mx: 2,
        mb: 2,
        borderRadius: 2,
        bgcolor: '#181825',
        border: '1px solid',
        borderColor: 'divider',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 2,
          py: 1.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        <PsychologyIcon
          sx={{
            fontSize: 18,
            color: isThinking ? '#B4BEFE' : 'text.secondary',
          }}
        />
        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: 'text.secondary',
          }}
        >
          Thinking Process
        </Typography>
        {bouts.length > 1 && (
          <Typography
            variant="caption"
            sx={{
              color: alpha('#B4BEFE', 0.7),
              fontWeight: 500,
            }}
          >
            ({bouts.length} bout{bouts.length !== 1 ? 's' : ''})
          </Typography>
        )}
      </Box>

      {/* Hidden bouts indicator */}
      {hiddenCount > 0 && (
        <Box
          sx={{
            px: 2,
            py: 1,
            borderBottom: '1px dashed',
            borderColor: alpha('#B4BEFE', 0.2),
            bgcolor: alpha('#B4BEFE', 0.03),
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: 'text.disabled',
              fontStyle: 'italic',
            }}
          >
            {hiddenCount} earlier thinking bout{hiddenCount !== 1 ? 's' : ''} hidden
          </Typography>
        </Box>
      )}

      {/* Bouts List */}
      <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {boutsToDisplay.map((bout, index) => (
          <Box key={bout.id}>
            {/* Visual separator between bouts (dashed divider) */}
            {index > 0 && (
              <Divider
                sx={{
                  mb: 1,
                  borderStyle: 'dashed',
                  borderColor: alpha('#B4BEFE', 0.15),
                }}
              />
            )}
            <ThinkingBout
              bout={bout}
              // Expand the most recent (current) bout by default
              defaultExpanded={index === boutsToDisplay.length - 1 && !bout.isComplete}
            />
          </Box>
        ))}
      </Box>
    </Box>
  );
}
