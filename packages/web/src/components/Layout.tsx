/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useRef, useEffect, useState } from 'react';
import {
  Box,
  AppBar,
  Toolbar,
  Typography,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Badge,
  Chip,
  Tooltip,
  Menu,
  MenuItem,
  ListSubheader,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  Menu as MenuIcon,
  Chat as ChatIcon,
  Description as DescriptionIcon,
  Settings as SettingsIcon,
  Terminal as TerminalIcon,
  SmartToy as SmartToyIcon,
  DataUsage as DataUsageIcon,
  Dns as DnsIcon,
  VpnKey as VpnKeyIcon,
  LibraryBooks as LibraryBooksIcon,
  DeleteSweep as DeleteSweepIcon,
  History as HistoryIcon,
  Warning as WarningIcon,
  Security as SecurityIcon,
  ArrowDropDown as ArrowDropDownIcon,
  ViewSidebar as ViewSidebarIcon,
  Close as CloseIcon,
  Folder as FolderIcon,
} from '@mui/icons-material';
import { ActivityLog } from './ActivityLog';
import type { ActivityLogEntry } from './ActivityLog';
import { ContextViewer } from './ContextViewer';
import { ToolPanelSection } from './ToolPanelSection';
import { Divider as MuiDivider } from '@mui/material';
import type { AgentStatus } from './AgentStatusIndicator';
import { AgentStatusIndicator } from './AgentStatusIndicator';
import { ServerConnectionIndicator } from './ServerConnectionIndicator';

const drawerWidth = 240;
const activityWidth = 350;
const mobileActivityWidth = 300;

interface ModelOption {
  id: string;
  name: string;
  category: string;
}

interface LayoutProps {
  children: React.ReactNode;
  currentView: string;
  onViewChange: (view: string) => void;
  status: {
    model: string;
    tokenUsage: number;
    mcpServers: string[];
    authType?: string;
    contextFiles?: string[];
    cwd?: string;
  };
  agentStatus: AgentStatus;
  serverConnected: boolean;
  onToggleDebug: () => void;
  activityLog: ActivityLogEntry[];
  onClearContext: () => void;
  onOpenSessionBrowser?: () => void;
  approvalMode?: string;
  onToggleYoloMode?: () => void;
  availableModels?: ModelOption[];
  onModelChange?: (model: string) => void;
}

export function Layout({
  children,
  currentView,
  onViewChange,
  status,
  agentStatus,
  serverConnected,
  onToggleDebug,
  activityLog,
  onClearContext,
  onOpenSessionBrowser,
  approvalMode,
  onToggleYoloMode,
  availableModels,
  onModelChange,
}: LayoutProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isSmall = useMediaQuery(theme.breakpoints.down('sm'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activityLogOpen, setActivityLogOpen] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const [modelMenuAnchor, setModelMenuAnchor] = useState<null | HTMLElement>(
    null,
  );
  const activityLogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activityLogRef.current) {
      activityLogRef.current.scrollTop = activityLogRef.current.scrollHeight;
    }
  }, [activityLog]);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleActivityLogToggle = () => {
    setActivityLogOpen(!activityLogOpen);
  };

  // ... in component

  const drawer = (
    <div>
      <Toolbar
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          py: 1,
        }}
      >
        <Typography
          variant="subtitle1"
          noWrap
          component="div"
          sx={{ fontWeight: 'bold', lineHeight: 1.2 }}
        >
          Gemini CLI Web
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontSize: '0.7rem' }}
        >
          v{__APP_VERSION__} ({__COMMIT_HASH__})
        </Typography>
      </Toolbar>
      <List>
        <ListItem disablePadding>
          <ListItemButton
            selected={currentView === 'chat'}
            onClick={() => onViewChange('chat')}
          >
            <ListItemIcon>
              <ChatIcon />
            </ListItemIcon>
            <ListItemText primary="Chat" />
          </ListItemButton>
        </ListItem>
        <ListItem disablePadding>
          <ListItemButton
            selected={currentView === 'files'}
            onClick={() => onViewChange('files')}
          >
            <ListItemIcon>
              <DescriptionIcon />
            </ListItemIcon>
            <ListItemText primary="Files" />
          </ListItemButton>
        </ListItem>
        <ListItem disablePadding>
          <ListItemButton
            selected={currentView === 'settings'}
            onClick={() => onViewChange('settings')}
          >
            <ListItemIcon>
              <SettingsIcon />
            </ListItemIcon>
            <ListItemText primary="Settings" />
          </ListItemButton>
        </ListItem>
        {onOpenSessionBrowser && (
          <ListItem disablePadding>
            <ListItemButton onClick={onOpenSessionBrowser}>
              <ListItemIcon>
                <HistoryIcon />
              </ListItemIcon>
              <ListItemText primary="History" />
            </ListItemButton>
          </ListItem>
        )}
      </List>

      {/* Tool Panel Section */}
      <MuiDivider sx={{ my: 1 }} />
      <ToolPanelSection />
    </div>
  );

  return (
    <Box sx={{ display: 'flex', height: '100vh', flexDirection: 'column' }}>
      <AppBar
        position="fixed"
        sx={{
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          ml: { sm: `${drawerWidth}px` },
          zIndex: (theme) => theme.zIndex.drawer + 1,
        }}
      >
        <Toolbar sx={{ gap: 1, minHeight: { xs: 56, sm: 64 } }}>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 1, display: { sm: 'none' } }}
          >
            <MenuIcon />
          </IconButton>

          {/* Agent Status - Primary Indicator */}
          <AgentStatusIndicator status={agentStatus} />

          {/* Divider */}
          <Box
            sx={{
              width: 1,
              height: 24,
              bgcolor: 'divider',
              mx: 1,
              display: { xs: 'none', sm: 'block' },
            }}
          />

          {/* Model Selector - Main Control */}
          <Tooltip title="Click to change model">
            <Chip
              icon={<SmartToyIcon sx={{ fontSize: 18 }} />}
              label={
                isSmall
                  ? undefined
                  : availableModels?.find((m) => m.id === status.model)?.name ||
                    status.model ||
                    'Unknown'
              }
              deleteIcon={isSmall ? undefined : <ArrowDropDownIcon />}
              onDelete={
                onModelChange && !isSmall
                  ? (e) => setModelMenuAnchor(e.currentTarget as HTMLElement)
                  : undefined
              }
              onClick={
                onModelChange
                  ? (e) => setModelMenuAnchor(e.currentTarget)
                  : undefined
              }
              size="small"
              sx={{
                bgcolor: 'rgba(137, 180, 250, 0.15)',
                color: 'primary.main',
                border: '1px solid',
                borderColor: 'rgba(137, 180, 250, 0.3)',
                fontWeight: 500,
                cursor: onModelChange ? 'pointer' : 'default',
                '&:hover': onModelChange
                  ? { bgcolor: 'rgba(137, 180, 250, 0.25)' }
                  : {},
                '& .MuiChip-icon': { color: 'primary.main' },
                '& .MuiChip-deleteIcon': { color: 'primary.main' },
                // Make chip more compact when only showing icon
                ...(isSmall && {
                  '& .MuiChip-icon': {
                    color: 'primary.main',
                    marginLeft: '8px',
                    marginRight: '-4px',
                  },
                }),
              }}
            />
          </Tooltip>
          <Menu
            anchorEl={modelMenuAnchor}
            open={Boolean(modelMenuAnchor)}
            onClose={() => setModelMenuAnchor(null)}
            anchorOrigin={{
              vertical: 'bottom',
              horizontal: 'left',
            }}
          >
            {availableModels && availableModels.length > 0 ? (
              <>
                <ListSubheader sx={{ bgcolor: 'background.paper' }}>
                  Preview Models
                </ListSubheader>
                {availableModels
                  .filter((m) => m.category === 'preview')
                  .map((model) => (
                    <MenuItem
                      key={model.id}
                      selected={model.id === status.model}
                      onClick={() => {
                        onModelChange?.(model.id);
                        setModelMenuAnchor(null);
                      }}
                    >
                      {model.name}
                    </MenuItem>
                  ))}
                <ListSubheader sx={{ bgcolor: 'background.paper' }}>
                  Stable Models
                </ListSubheader>
                {availableModels
                  .filter((m) => m.category === 'stable')
                  .map((model) => (
                    <MenuItem
                      key={model.id}
                      selected={model.id === status.model}
                      onClick={() => {
                        onModelChange?.(model.id);
                        setModelMenuAnchor(null);
                      }}
                    >
                      {model.name}
                    </MenuItem>
                  ))}
              </>
            ) : (
              <MenuItem disabled>No models available</MenuItem>
            )}
          </Menu>

          {/* Spacer */}
          <Box sx={{ flexGrow: 1 }} />

          {/* Secondary Status Items */}
          <Box
            sx={{
              display: { xs: 'none', md: 'flex' },
              alignItems: 'center',
              gap: 1.5,
            }}
          >
            {/* Token Usage */}
            <Tooltip title="Total tokens used in this session">
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.5,
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 1,
                  bgcolor: 'rgba(166, 227, 161, 0.1)',
                  border: '1px solid rgba(166, 227, 161, 0.2)',
                }}
              >
                <DataUsageIcon sx={{ fontSize: 16, color: 'success.main' }} />
                <Typography
                  variant="caption"
                  sx={{ fontWeight: 500, color: 'success.main' }}
                >
                  {status.tokenUsage.toLocaleString()}
                </Typography>
              </Box>
            </Tooltip>

            {/* CWD Display */}
            {status.cwd && (
              <Tooltip title={`Current Working Directory: ${status.cwd}`}>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.5,
                    px: 1.5,
                    py: 0.5,
                    borderRadius: 1,
                    bgcolor: 'rgba(137, 180, 250, 0.1)',
                    border: '1px solid rgba(137, 180, 250, 0.2)',
                    maxWidth: 200,
                  }}
                >
                  <FolderIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                  <Typography
                    variant="caption"
                    sx={{
                      fontWeight: 500,
                      color: 'primary.main',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {status.cwd.split('/').pop() || status.cwd}
                  </Typography>
                </Box>
              </Tooltip>
            )}

            {/* Auth Type */}
            {status.authType && (
              <Tooltip title={`Authenticated via ${status.authType}`}>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.5,
                    px: 1.5,
                    py: 0.5,
                    borderRadius: 1,
                    bgcolor: 'rgba(203, 166, 247, 0.1)',
                    border: '1px solid rgba(203, 166, 247, 0.2)',
                  }}
                >
                  <VpnKeyIcon sx={{ fontSize: 16, color: 'secondary.main' }} />
                  <Typography
                    variant="caption"
                    sx={{ fontWeight: 500, color: 'secondary.main' }}
                  >
                    {status.authType}
                  </Typography>
                </Box>
              </Tooltip>
            )}
          </Box>

          {/* Divider before actions */}
          <Box
            sx={{
              width: 1,
              height: 24,
              bgcolor: 'divider',
              mx: 1,
              display: { xs: 'none', sm: 'block' },
            }}
          />

          {/* Action Buttons */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {/* YOLO Mode Toggle */}
            {onToggleYoloMode && (
              <Tooltip
                title={
                  approvalMode === 'yolo'
                    ? 'YOLO Mode: All tools auto-approved. Click to disable.'
                    : 'Safe Mode: Tools require approval. Click to enable YOLO.'
                }
              >
                <Chip
                  icon={
                    approvalMode === 'yolo' ? (
                      <WarningIcon sx={{ fontSize: 16 }} />
                    ) : (
                      <SecurityIcon sx={{ fontSize: 16 }} />
                    )
                  }
                  label={
                    isSmall
                      ? undefined
                      : approvalMode === 'yolo'
                        ? 'YOLO'
                        : 'Safe'
                  }
                  size="small"
                  onClick={onToggleYoloMode}
                  sx={{
                    cursor: 'pointer',
                    fontWeight: 500,
                    ...(approvalMode === 'yolo'
                      ? {
                          bgcolor: 'rgba(250, 179, 135, 0.2)',
                          color: 'warning.main',
                          border: '1px solid',
                          borderColor: 'rgba(250, 179, 135, 0.4)',
                          '& .MuiChip-icon': { color: 'warning.main' },
                          '&:hover': {
                            bgcolor: 'rgba(250, 179, 135, 0.3)',
                          },
                        }
                      : {
                          bgcolor: 'rgba(166, 227, 161, 0.1)',
                          color: 'success.main',
                          border: '1px solid',
                          borderColor: 'rgba(166, 227, 161, 0.2)',
                          '& .MuiChip-icon': { color: 'success.main' },
                          '&:hover': {
                            bgcolor: 'rgba(166, 227, 161, 0.2)',
                          },
                        }),
                    // Make chip more compact when only showing icon
                    ...(isSmall && {
                      '& .MuiChip-icon': {
                        marginLeft: '8px',
                        marginRight: '-4px',
                        color:
                          approvalMode === 'yolo'
                            ? 'warning.main'
                            : 'success.main',
                      },
                    }),
                  }}
                />
              </Tooltip>
            )}

            <Tooltip title="Clear chat history">
              <IconButton
                onClick={onClearContext}
                size="small"
                sx={{
                  color: 'text.secondary',
                  '&:hover': {
                    color: 'error.main',
                    bgcolor: 'rgba(243, 139, 168, 0.1)',
                  },
                }}
              >
                <DeleteSweepIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>

          {/* Right Side Status & Actions */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: { xs: 0.5, sm: 1, md: 2 },
            }}
          >
            {status.contextFiles && status.contextFiles.length > 0 && (
              <Chip
                icon={<LibraryBooksIcon style={{ color: 'inherit' }} />}
                label={
                  isSmall
                    ? status.contextFiles.length
                    : `${status.contextFiles.length} Context`
                }
                size="small"
                variant="outlined"
                onClick={() => setShowContext(true)}
                sx={{
                  color: 'inherit',
                  borderColor: 'rgba(255, 255, 255, 0.3)',
                  cursor: 'pointer',
                }}
              />
            )}

            {status.mcpServers.length > 0 && (
              <Box
                sx={{
                  display: { xs: 'none', sm: 'flex' },
                  alignItems: 'center',
                  gap: 0.5,
                  opacity: 0.8,
                  mr: { xs: 0, md: 2 },
                }}
              >
                <DnsIcon fontSize="small" color="inherit" />
                <Typography variant="caption" color="inherit">
                  {status.mcpServers.length} MCP
                </Typography>
              </Box>
            )}

            <ServerConnectionIndicator connected={serverConnected} />

            {/* Activity Log Toggle - visible on mobile/tablet */}
            {isMobile && (
              <Tooltip title="Toggle Activity Log">
                <IconButton
                  color="inherit"
                  onClick={handleActivityLogToggle}
                  sx={{
                    bgcolor: activityLogOpen
                      ? 'rgba(255, 255, 255, 0.15)'
                      : 'transparent',
                  }}
                >
                  <ViewSidebarIcon />
                </IconButton>
              </Tooltip>
            )}

            <IconButton
              color="inherit"
              onClick={onToggleDebug}
              title="Debug Console"
            >
              <Badge color="secondary" variant="dot" invisible={true}>
                <TerminalIcon />
              </Badge>
            </IconButton>
          </Box>
        </Toolbar>
      </AppBar>
      <Box sx={{ display: 'flex', flexGrow: 1, overflow: 'hidden' }}>
        <Box
          component="nav"
          sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}
          aria-label="mailbox folders"
        >
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={handleDrawerToggle}
            ModalProps={{
              keepMounted: true, // Better open performance on mobile.
            }}
            sx={{
              display: { xs: 'block', sm: 'none' },
              '& .MuiDrawer-paper': {
                boxSizing: 'border-box',
                width: drawerWidth,
              },
            }}
          >
            {drawer}
          </Drawer>
          <Drawer
            variant="permanent"
            sx={{
              display: { xs: 'none', sm: 'block' },
              '& .MuiDrawer-paper': {
                boxSizing: 'border-box',
                width: drawerWidth,
              },
            }}
            open
          >
            {drawer}
          </Drawer>
        </Box>
        <Box
          sx={{
            display: 'flex',
            flexGrow: 1,
            height: { xs: 'calc(100vh - 56px)', sm: 'calc(100vh - 64px)' },
            marginTop: { xs: '56px', sm: '64px' },
            overflow: 'hidden',
          }}
        >
          {/* Main Content Area */}
          <Box
            component="main"
            sx={{
              flexGrow: 1,
              width: {
                xs: '100%',
                md: `calc(100% - ${activityWidth}px)`,
              },
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {children}
          </Box>

          {/* Activity Log Pane - Desktop (permanent) */}
          <Box
            sx={{
              width: activityWidth,
              flexShrink: 0,
              height: '100%',
              borderLeft: '1px solid',
              borderColor: 'divider',
              display: { xs: 'none', md: 'flex' },
              flexDirection: 'column',
            }}
          >
            <AppBar position="static" color="default" elevation={1}>
              <Toolbar variant="dense">
                <Typography variant="subtitle1" sx={{ flexGrow: 1 }}>
                  Activity Log
                </Typography>
              </Toolbar>
            </AppBar>
            <Box
              ref={activityLogRef}
              sx={{ flexGrow: 1, overflowY: 'auto', p: 0 }}
            >
              <ActivityLog entries={activityLog} />
            </Box>
          </Box>

          {/* Activity Log Drawer - Mobile/Tablet (temporary) */}
          <Drawer
            anchor="right"
            variant="temporary"
            open={activityLogOpen}
            onClose={handleActivityLogToggle}
            ModalProps={{
              keepMounted: true,
            }}
            sx={{
              display: { xs: 'block', md: 'none' },
              '& .MuiDrawer-paper': {
                boxSizing: 'border-box',
                width: { xs: '85vw', sm: mobileActivityWidth },
                maxWidth: activityWidth,
              },
            }}
          >
            <AppBar position="static" color="default" elevation={1}>
              <Toolbar variant="dense">
                <Typography variant="subtitle1" sx={{ flexGrow: 1 }}>
                  Activity Log
                </Typography>
                <IconButton size="small" onClick={handleActivityLogToggle}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Toolbar>
            </AppBar>
            <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 0 }}>
              <ActivityLog entries={activityLog} />
            </Box>
          </Drawer>
        </Box>
      </Box>
      <ContextViewer
        open={showContext}
        onClose={() => setShowContext(false)}
        contextFiles={status.contextFiles || []}
      />
    </Box>
  );
}
