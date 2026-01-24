/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { Box, Typography, useTheme, alpha } from '@mui/material';
import {
  Build as ToolIcon,
  CheckCircle as SuccessIcon,
  Error as ErrorIcon,
  Info as InfoIcon,
  Person as UserIcon,
  SmartToy as AssistantIcon,
  Warning as WarningIcon,
  Code as CodeIcon,
} from '@mui/icons-material';

// Define a type for log entries
export interface ActivityLogEntry {
  type:
    | 'tool_call'
    | 'tool_response'
    | 'mcp_call'
    | 'mcp_response'
    | 'command'
    | 'user_input'
    | 'gemini_response'
    | 'info'
    | 'error'
    | 'confirmation_request'
    | 'thought';
  timestamp: string;
  content: unknown;
  callId?: string;
}

interface ActivityLogProps {
  entries: ActivityLogEntry[];
}

function getEntryConfig(type: ActivityLogEntry['type']) {
  switch (type) {
    case 'user_input':
      return {
        icon: UserIcon,
        color: '#89B4FA',
        label: 'User',
        bgAlpha: 0.08,
      };
    case 'gemini_response':
      return {
        icon: AssistantIcon,
        color: '#CBA6F7',
        label: 'Assistant',
        bgAlpha: 0.08,
      };
    case 'tool_call':
      return {
        icon: ToolIcon,
        color: '#89DCEB',
        label: 'Tool Call',
        bgAlpha: 0.08,
      };
    case 'tool_response':
      return {
        icon: SuccessIcon,
        color: '#A6E3A1',
        label: 'Tool Response',
        bgAlpha: 0.08,
      };
    case 'confirmation_request':
      return {
        icon: WarningIcon,
        color: '#FAB387',
        label: 'Confirmation',
        bgAlpha: 0.1,
      };
    case 'error':
      return {
        icon: ErrorIcon,
        color: '#F38BA8',
        label: 'Error',
        bgAlpha: 0.1,
      };
    case 'command':
      return {
        icon: CodeIcon,
        color: '#F9E2AF',
        label: 'Command',
        bgAlpha: 0.08,
      };
    case 'mcp_call':
    case 'mcp_response':
      return {
        icon: CodeIcon,
        color: '#94E2D5',
        label: type === 'mcp_call' ? 'MCP Call' : 'MCP Response',
        bgAlpha: 0.08,
      };
    case 'thought':
      return {
        icon: AssistantIcon,
        color: '#B4BEFE',
        label: 'Thinking',
        bgAlpha: 0.06,
      };
    default:
      return {
        icon: InfoIcon,
        color: '#A6ADC8',
        label: 'Info',
        bgAlpha: 0.05,
      };
  }
}

export function ActivityLog({ entries }: ActivityLogProps) {
  const theme = useTheme();

  if (entries.length === 0) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: 'text.disabled',
          p: 3,
        }}
      >
        <InfoIcon sx={{ fontSize: 32, mb: 1, opacity: 0.5 }} />
        <Typography variant="body2" sx={{ opacity: 0.7 }}>
          No activity yet
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 1 }}>
      {entries.map((entry, index) => {
        const config = getEntryConfig(entry.type);
        const IconComponent = config.icon;
        const contentStr =
          typeof entry.content === 'string'
            ? entry.content
            : JSON.stringify(entry.content, null, 2);
        const isLongContent = contentStr.length > 200;

        return (
          <Box
            key={index}
            sx={{
              display: 'flex',
              gap: 1.5,
              p: 1.5,
              borderRadius: 1.5,
              bgcolor: alpha(config.color, config.bgAlpha),
              border: '1px solid',
              borderColor: alpha(config.color, 0.15),
              transition: 'all 0.15s ease',
              '&:hover': {
                bgcolor: alpha(config.color, config.bgAlpha + 0.03),
                borderColor: alpha(config.color, 0.25),
              },
            }}
          >
            {/* Icon */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'flex-start',
                pt: 0.25,
              }}
            >
              <IconComponent
                sx={{
                  fontSize: 18,
                  color: config.color,
                }}
              />
            </Box>

            {/* Content */}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              {/* Header */}
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  mb: 0.5,
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 600,
                    color: config.color,
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em',
                  }}
                >
                  {config.label}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: 'text.disabled',
                    fontSize: '0.7rem',
                  }}
                >
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </Typography>
                {entry.callId && (
                  <Typography
                    variant="caption"
                    sx={{
                      color: 'text.disabled',
                      fontSize: '0.65rem',
                      fontFamily: 'monospace',
                      bgcolor: alpha(theme.palette.text.primary, 0.05),
                      px: 0.75,
                      py: 0.25,
                      borderRadius: 0.5,
                    }}
                  >
                    {entry.callId.substring(0, 8)}
                  </Typography>
                )}
              </Box>

              {/* Content */}
              <Box
                component="pre"
                sx={{
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontSize: '0.75rem',
                  lineHeight: 1.5,
                  m: 0,
                  color: 'text.secondary',
                  fontFamily: 'monospace',
                  maxHeight: isLongContent ? 120 : 'none',
                  overflow: isLongContent ? 'hidden' : 'visible',
                  position: 'relative',
                  ...(isLongContent && {
                    '&::after': {
                      content: '""',
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      height: 40,
                      background: `linear-gradient(transparent, ${alpha(config.color, config.bgAlpha * 2)})`,
                      pointerEvents: 'none',
                    },
                  }),
                }}
              >
                {contentStr}
              </Box>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
