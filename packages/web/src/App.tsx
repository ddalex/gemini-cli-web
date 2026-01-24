/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Box,
  TextField,
  Paper,
  Typography,
  Popper,
  List,
  ListItemButton,
  ListItemText,
  LinearProgress,
  CircularProgress,
  IconButton,
} from '@mui/material';
import {
  Stop as StopIcon,
  Send as SendIcon,
  ContentCopy as CopyIcon,
  Check as CheckIcon,
} from '@mui/icons-material';
import { Tooltip } from '@mui/material';
import { Layout } from './components/Layout';
import { FileViewer } from './components/FileViewer';
import { SettingsView } from './components/SettingsView';
import { ConfirmationDialog } from './components/ConfirmationDialog';
import { SessionBrowser } from './components/SessionBrowser';
import type { LogEntry } from './components/DebugDrawer';
import { DebugDrawer } from './components/DebugDrawer';
import type { ToolCall } from './components/ToolActivity';
import type { ActivityLogEntry } from './components/ActivityLog';
import ReactMarkdown from 'react-markdown';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import {
  SubagentProvider,
  useSubagentState,
  useSubagentDispatch,
} from './contexts/SubagentContext';
import {
  ThinkingProvider,
  useThinkingUpdater,
} from './contexts/ThinkingContext';
import {
  ToolPanelProvider,
  useToolPanelUpdater,
} from './contexts/ToolPanelContext';
import { SubagentView } from './components/SubagentView';
import { ThinkingPanel } from './components/ThinkingPanel';
import { ToolDetailView } from './components/ToolDetailView';
import { useToolPanelState } from './contexts/ToolPanelContext';
import { SubagentTabs } from './components/SubagentTabs';
import { useImageUpload } from './hooks/useImageUpload';
import { ImageUploadButton } from './components/ImageUploadButton';
import { ImageAttachmentList } from './components/ImageAttachment';
import {
  NotificationProvider,
  useNotifications,
} from './contexts/NotificationContext';
import { NotificationStack } from './components/NotificationStack';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import {
  vscDarkPlus,
  vs,
  // eslint-disable-next-line import/no-internal-modules
} from 'react-syntax-highlighter/dist/esm/styles/prism';
import { usePhraseCycler } from './hooks/usePhraseCycler';
import { useSlashCommands } from './hooks/useSlashCommands';
import type { CommandContext } from './commands/types';
import type { AgentStatus } from './components/AgentStatusIndicator';

function AppContent() {
  const [currentView, setCurrentView] = useState('chat');
  const [messages, setMessages] = useState<
    Array<{ role: string; content: string }>
  >([]);
  const [input, setInput] = useState('');
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState({
    model: '',
    tokenUsage: 0,
    mcpServers: [] as string[],
    contextFiles: [] as string[],
    cwd: '',
  });
  const [agentStatus, setAgentStatus] = useState<AgentStatus>('idle');
  const [pendingToolCall, setPendingToolCall] = useState<ToolCall | null>(null);
  const [toolCalls, setToolCalls] = useState<ToolCall[]>([]);
  const [approvalMode, setApprovalMode] = useState<string>('default');
  const [availableModels, setAvailableModels] = useState<
    Array<{ id: string; name: string; category: string }>
  >([]);
  const [fileToOpen, setFileToOpen] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [modelCapabilities, setModelCapabilities] = useState<{
    multimodal: boolean;
  }>({ multimodal: true }); // Default to true for most Gemini models
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const lastLogTimestamp = useRef<number>(0);

  // Subagent state and dispatch
  const subagentState = useSubagentState();
  const subagentDispatch = useSubagentDispatch();

  // Notifications
  const { showNotification } = useNotifications();

  // Thinking state
  const { addThought, completeThinking, clearThinking } = useThinkingUpdater();

  // Tool panel state
  const {
    addTool,
    addSubagent: addToolPanelSubagent,
    updateStatus: updateToolStatus,
  } = useToolPanelUpdater();
  const { selectedItemId } = useToolPanelState();

  // Image upload
  const {
    attachedImages,
    isProcessing: isImageProcessing,
    error: imageError,
    fileInputRef,
    removeImage,
    clearImages,
    handlePaste,
    openFilePicker,
    handleFileInputChange,
    getImagesForSubmission,
    canAddMore,
  } = useImageUpload({ maxImages: 5 });

  // Debug Drawer State
  const [showDebug, setShowDebug] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  // Session Browser State
  const [showSessionBrowser, setShowSessionBrowser] = useState(false);

  // Session tracking
  const [sessionStartTime] = useState<Date>(() => new Date());

  // Autocomplete state
  // 'files' replaced by 'suggestedFiles' fetched from server
  const [suggestedFiles, setSuggestedFiles] = useState<string[]>([]);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [autocompleteLoading, setAutocompleteLoading] = useState(false);
  const [autocompleteError, setAutocompleteError] = useState<string | null>(
    null,
  );
  const autocompleteAbortRef = useRef<AbortController | null>(null);
  const autocompleteDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const inputRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadingPhrase = usePhraseCycler(isProcessing, !!pendingToolCall);

  // Sync subagent tabs with selected item in sidebar
  useEffect(() => {
    if (selectedItemId) {
      // If it's a subagent, make sure the tab is also active
      if (subagentState.agents.has(selectedItemId)) {
        if (subagentState.activeTabId !== selectedItemId) {
          subagentDispatch({ type: 'SET_ACTIVE_TAB', tabId: selectedItemId });
        }
      } else {
        // If it's a tool, clear subagent active tab
        if (subagentState.activeTabId !== null) {
          subagentDispatch({ type: 'SET_ACTIVE_TAB', tabId: null });
        }
      }
    } else {
      // If nothing selected in sidebar, clear subagent active tab
      if (subagentState.activeTabId !== null) {
        subagentDispatch({ type: 'SET_ACTIVE_TAB', tabId: null });
      }
    }
  }, [
    selectedItemId,
    subagentState.agents,
    subagentState.activeTabId,
    subagentDispatch,
  ]);

  // Slash command context callbacks
  const clearChat = useCallback(() => {
    setMessages([]);
    setToolCalls([]);
    clearThinking();
  }, [clearThinking]);

  const openSettings = useCallback(() => {
    setCurrentView('settings');
  }, []);

  const openSessionBrowser = useCallback(() => {
    setShowSessionBrowser(true);
  }, []);

  const { setTheme, currentTheme, availableThemes } = useTheme();

  const addSystemMessage = useCallback((content: string) => {
    setMessages((prev) => [...prev, { role: 'system', content }]);
  }, []);

  // Command context for slash commands
  const commandContext: CommandContext = {
    clearChat,
    openSettings,
    openSessionBrowser,
    setTheme,
    sendToAgent: () => {}, // Not used for now
    addSystemMessage,
    currentTheme,
    availableThemes,
    currentModel: status.model || 'Unknown',
    messageCount: messages.length,
    sessionStartTime,
  };

  const { isSlashCommand, executeCommand } = useSlashCommands({
    context: commandContext,
  });

  // Track recently copied code blocks for UI feedback
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const addActivityLog = useCallback(
    (type: ActivityLogEntry['type'], content: unknown, callId?: string) => {
      const now = Date.now();
      if (now - lastLogTimestamp.current < 100) {
        // Check latest state inside setter to avoid dependency loop
        setActivityLog((prev) => {
          const lastEntry = prev[prev.length - 1];
          if (
            lastEntry &&
            lastEntry.type === type &&
            JSON.stringify(lastEntry.content) === JSON.stringify(content)
          ) {
            return prev;
          }
          return [
            ...prev,
            { type, content, callId, timestamp: new Date().toISOString() },
          ];
        });
        return;
      }
      lastLogTimestamp.current = now;
      setActivityLog((prev) => [
        ...prev,
        { type, content, callId, timestamp: new Date().toISOString() },
      ]);
    },
    [],
  );

  const copyToClipboard = useCallback(
    async (code: string, id: string) => {
      try {
        await navigator.clipboard.writeText(code);
        setCopiedCodeId(id);
        setTimeout(() => setCopiedCodeId(null), 2000);
      } catch (err) {
        showNotification('Failed to copy to clipboard', 'error');
        addActivityLog('error', `Failed to copy to clipboard: ${err}`);
      }
    },
    [showNotification, addActivityLog],
  );

  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    const connectWs = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host;

      ws.current = new WebSocket(`${protocol}//${host}/ws`);

      ws.current.onopen = () => {
        setConnected(true);
        setAgentStatus('idle');
      };

      ws.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          // ... (rest of onmessage as before)
          if (data.type === 'chunk') {
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.role === 'model') {
                return [
                  ...prev.slice(0, -1),
                  { ...last, content: last.content + data.content },
                ];
              } else {
                return [...prev, { role: 'model', content: data.content }];
              }
            });
            // Removed duplicate activity log for response chunk
          } else if (data.type === 'done') {
            setIsProcessing(false);
            setAgentStatus('idle');
            completeThinking();
            // Removed duplicate activity log for stream done
          } else if (data.type === 'error') {
            setMessages((prev) => [
              ...prev,
              { role: 'model', content: `Error: ${data.error}` },
            ]);
            setIsProcessing(false);
            setAgentStatus('idle');
            addActivityLog('error', data.error);
          } else if (data.type === 'status') {
            setStatus({
              model: data.model,
              tokenUsage: data.tokens,
              mcpServers: data.mcpServers,
              contextFiles: data.contextFiles || [],
              cwd: data.cwd || '',
            });
          } else if (data.type === 'tool_update') {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const calls = data.toolCalls as any[];
            setToolCalls(calls);
            const waiting = calls.find(
              (tc) => tc.status === 'awaiting_approval',
            );
            if (waiting) {
              setAgentStatus('executing');
            } else if (calls.some((call) => call.status === 'running')) {
              setAgentStatus('executing');
            } else {
              setAgentStatus('thinking');
            }
            setPendingToolCall(waiting || null);
            addActivityLog('tool_call', calls);

            // Feed to tool panel context
            for (const call of calls) {
              const toolId = call.request.callId;
              const toolName = call.request.name;

              // Add tool if new
              if (call.status === 'scheduled' || call.status === 'validating') {
                addTool(toolId, toolName, call.request.args);
              }

              // Update status based on tool call status
              if (call.status === 'success') {
                updateToolStatus(
                  toolId,
                  'completed',
                  call.resultDisplay,
                  undefined,
                );
              } else if (
                call.status === 'error' ||
                call.status === 'cancelled'
              ) {
                updateToolStatus(
                  toolId,
                  'error',
                  call.resultDisplay,
                  call.error,
                );
              } else if (call.status === 'executing' && call.liveOutput) {
                updateToolStatus(toolId, 'running', call.liveOutput, undefined);
              }
            }
          } else if (data.type === 'log') {
            setLogs((prev) => [...prev, data]);
            addActivityLog('info', `Log [${data.level}]: ${data.message}`);
          } else if (data.type === 'subagent_spawned') {
            // Handle subagent spawned event
            subagentDispatch({
              type: 'SPAWN',
              payload: {
                agentId: data.agentId,
                agentName: data.agentName,
                task: data.task,
              },
            });
            addActivityLog('info', `Subagent spawned: ${data.agentName}`);
            // Add to tool panel
            addToolPanelSubagent(data.agentId, data.agentName, data.task);
          } else if (data.type === 'subagent_activity') {
            // Handle subagent activity event
            subagentDispatch({
              type: 'ACTIVITY',
              payload: {
                agentId: data.agentId,
                agentName: data.agentName,
                event: data.event,
              },
            });
            // Also update tool panel for live view
            if (data.event?.data) {
              const content =
                typeof data.event.data === 'string'
                  ? data.event.data
                  : JSON.stringify(data.event.data, null, 2);
              updateToolStatus(data.agentId, 'running', content);
            }
          } else if (data.type === 'subagent_completed') {
            // Handle subagent completed event
            subagentDispatch({
              type: 'COMPLETE',
              payload: {
                agentId: data.agentId,
                status: data.status,
                result: data.result,
              },
            });
            addActivityLog(
              'info',
              `Subagent completed: ${data.agentId} (${data.status})`,
            );
            // Update tool panel
            updateToolStatus(
              data.agentId,
              data.status === 'completed' ? 'completed' : 'error',
              data.result,
            );
          } else if (data.type === 'approval_mode_changed') {
            setApprovalMode(data.mode);
            addActivityLog('info', `Approval mode changed to: ${data.mode}`);
          } else if (data.type === 'model_changed') {
            // Model changed via server, status update will follow
            addActivityLog('info', `Model changed to: ${data.model}`);
          } else if (data.type === 'user_message') {
            // User message from CLI
            setMessages((prev) => {
              const lastMsg = prev[prev.length - 1];
              // Avoid duplicate if the last message is identical (optimistic update)
              if (
                lastMsg &&
                lastMsg.role === 'user' &&
                lastMsg.content === data.content
              ) {
                return prev;
              }
              return [...prev, { role: 'user', content: data.content }];
            });
            setIsProcessing(true);
            setAgentStatus('thinking');
            addActivityLog('user_input', data.content);
          } else if (data.type === 'thought') {
            // Thought/thinking update from model
            if (data.thought) {
              setAgentStatus('thinking');
              addActivityLog(
                'thought',
                `${data.thought.subject}: ${data.thought.text}`,
              );
              // Feed to thinking context
              addThought(
                data.thought.subject || 'thinking',
                data.thought.text || '',
              );
            }
          } else if (data.type === 'streaming_state') {
            // Streaming state update
            const state = data.state;
            if (state === 'Idle') {
              setAgentStatus('idle');
              setIsProcessing(false);
            } else if (state === 'Responding') {
              setAgentStatus('thinking');
              setIsProcessing(true);
            } else if (state === 'WaitingForConfirmation') {
              setAgentStatus('executing');
            }
          } else if (data.type === 'initial_sync') {
            // Handle initial sync from server
            if (data.modelCapabilities) {
              setModelCapabilities(data.modelCapabilities);
            }
            addActivityLog('info', 'Connected to server');
          }
        } catch (e) {
          addActivityLog('error', `WS parse error: ${e}`);
        }
      };

      ws.current.onclose = () => {
        setConnected(false);
        setAgentStatus('idle');
      };
    };

    // Initialize Agent
    const initAgent = async (retries = 3, delay = 1000) => {
      try {
        setAgentStatus('thinking');
        const res = await fetch('/api/agent/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cwd: '' }), // Use default cwd
        });

        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Server returned ${res.status}: ${text}`);
        }

        await res.json();
        addActivityLog('info', 'Agent initialized');
        connectWs();

        // Fetch activity log history
        fetch('/api/activity/log')
          .then((res) => res.json())
          .then((data) => {
            if (data.log && Array.isArray(data.log)) {
              // Merge or replace? Replace is simpler for "all state on server"
              // But we want to keep local events like "Agent initialized" we just added.
              // Actually, if the server log contains everything, we should just use it.
              // But 'Agent initialized' is a client-side event.
              // Let's prepend server logs to current log?
              // Or better, setActivityLog to server logs + new ones.
              // Since init runs on mount, activityLog is likely empty except for maybe one or two items.

              // We need to map server log format to client ActivityLogEntry if they differ.
              // Server sends { type: 'log', level, message, timestamp, content }
              // Client expects ActivityLogEntry

              // For now, let's just append them.
              setActivityLog((prev) => {
                // Filter out duplicates based on timestamp/content if needed,
                // but simply setting it might be safer if we assume server is truth.
                // However, we don't want to overwrite the 'info: Agent initialized' we just added.

                const serverLogs = data.log as ActivityLogEntry[];
                // simple merge: server logs first, then existing client logs
                // removing duplicates would be better
                const newLogs = [...serverLogs, ...prev];
                // Deduplicate by timestamp + content string
                const seen = new Set();
                return newLogs
                  .filter((entry) => {
                    const key = `${entry.timestamp}-${JSON.stringify(entry.content)}`;
                    if (seen.has(key)) return false;
                    seen.add(key);
                    return true;
                  })
                  .sort(
                    (a, b) =>
                      new Date(a.timestamp).getTime() -
                      new Date(b.timestamp).getTime(),
                  );
              });
            }
          })
          .catch((err) => {
            addActivityLog('error', `Failed to fetch activity log: ${err}`);
          });

        // Fetch approval mode
        fetch('/api/approval-mode')
          .then((res) => res.json())
          .then((data) => {
            if (data.mode) {
              setApprovalMode(data.mode);
            }
          })
          .catch((err) => {
            addActivityLog('error', `Failed to fetch approval mode: ${err}`);
          });

        // Fetch available models
        fetch('/api/models')
          .then((res) => res.json())
          .then((data) => {
            if (data.models) {
              setAvailableModels(data.models);
            }
          })
          .catch((err) => {
            addActivityLog('error', `Failed to fetch models: ${err}`);
          });
      } catch (err) {
        if (retries > 0) {
          addActivityLog(
            'info',
            `Init failed, retrying in ${delay}ms... (${err})`,
          );
          setTimeout(() => {
            void initAgent(retries - 1, delay * 2);
          }, delay);
        } else {
          addActivityLog('error', `Agent init failed: ${err}`);
          setAgentStatus('idle');
        }
      }
    };

    void initAgent();

    return () => {
      if (ws.current) ws.current.close();
    };
  }, [
    addActivityLog,
    subagentDispatch,
    addThought,
    completeThinking,
    addTool,
    addToolPanelSubagent,
    updateToolStatus,
  ]); // Effect runs only once on mount

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, toolCalls, isProcessing]);

  const handleClearContext = () => {
    if (!ws.current) return;
    void fetch('/api/chat/clear', { method: 'POST' })
      .then(() => {
        setMessages([]);
        setStatus((prev) => ({ ...prev, tokenUsage: 0 }));
        addActivityLog('info', 'Context cleared.');
      })
      .catch((err) => {
        addActivityLog('error', `Failed to clear context: ${err}`);
      });
  };

  const handleStop = () => {
    if (ws.current && isProcessing) {
      setIsProcessing(false);
      setAgentStatus('idle');
      addActivityLog('info', 'Processing stopped by user.');
    }
  };

  const handleSend = async () => {
    if (!input.trim() && attachedImages.length === 0) return;
    const content = input;
    setInput('');

    // Check if input is a slash command (only if no images attached)
    if (attachedImages.length === 0 && isSlashCommand(content)) {
      // Show the command in chat
      setMessages((prev) => [...prev, { role: 'user', content }]);

      // Execute the command
      const result = await executeCommand(content);

      // Show result if there's a message
      if (result.message !== undefined) {
        const msg = result.message;
        setMessages((prev) => [...prev, { role: 'system', content: msg }]);
      }

      return;
    }

    // Regular message - send to agent
    if (!ws.current) return;

    // Get attached images for submission
    const images = getImagesForSubmission();

    // Create display content (show image count if images attached)
    const displayContent =
      images.length > 0
        ? `${content}${content ? ' ' : ''}[${images.length} image${images.length > 1 ? 's' : ''} attached]`
        : content;

    setMessages((prev) => [...prev, { role: 'user', content: displayContent }]);
    setIsProcessing(true);
    setAgentStatus('thinking');
    setToolCalls([]); // Clear previous tool calls

    // Send message with optional images
    const messagePayload: {
      type: string;
      content: string;
      images?: Array<{ mimeType: string; data: string }>;
    } = {
      type: 'message',
      content,
    };

    if (images.length > 0) {
      messagePayload.images = images;
    }

    ws.current.send(JSON.stringify(messagePayload));

    // Clear attached images after sending
    clearImages();
  };

  const handleToolConfirm = () => {
    if (!pendingToolCall || !ws.current) return;
    setAgentStatus('thinking');
    ws.current.send(
      JSON.stringify({
        type: 'tool_confirmation',
        callId: pendingToolCall.request.callId,
        approved: true,
      }),
    );
    addActivityLog(
      'confirmation_request',
      `Approved: ${pendingToolCall.request.name}`,
      pendingToolCall.request.callId,
    );
    setPendingToolCall(null);
  };

  const handleToolAlwaysApprove = () => {
    if (!pendingToolCall || !ws.current) return;
    setAgentStatus('thinking');
    ws.current.send(
      JSON.stringify({
        type: 'tool_confirmation',
        callId: pendingToolCall.request.callId,
        approved: true,
        alwaysApprove: true,
      }),
    );
    addActivityLog(
      'confirmation_request',
      `Always Approved: ${pendingToolCall.request.name}`,
      pendingToolCall.request.callId,
    );
    setPendingToolCall(null);
  };

  const handleToolDeny = () => {
    if (!pendingToolCall || !ws.current) return;
    setAgentStatus('idle');
    ws.current.send(
      JSON.stringify({
        type: 'tool_confirmation',
        callId: pendingToolCall.request.callId,
        approved: false,
      }),
    );
    addActivityLog(
      'confirmation_request',
      `Denied: ${pendingToolCall.request.name}`,
      pendingToolCall.request.callId,
    );
    setPendingToolCall(null);
  };

  const handleToggleYoloMode = useCallback(async () => {
    const newMode = approvalMode === 'yolo' ? 'default' : 'yolo';
    try {
      const res = await fetch('/api/approval-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: newMode }),
      });
      if (!res.ok) {
        throw new Error(`Failed to change approval mode: ${res.status}`);
      }
      const data = await res.json();
      setApprovalMode(data.mode);
      showNotification(
        newMode === 'yolo'
          ? 'YOLO mode enabled - all tool calls will be auto-approved'
          : 'YOLO mode disabled - tool calls will require approval',
        newMode === 'yolo' ? 'warning' : 'success',
      );
    } catch (err) {
      addActivityLog('error', `Failed to toggle YOLO mode: ${err}`);
      showNotification('Failed to toggle YOLO mode', 'error');
    }
  }, [approvalMode, addActivityLog, showNotification]);

  const handleModelChange = useCallback(
    async (newModel: string) => {
      try {
        const res = await fetch('/api/model', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: newModel }),
        });
        if (!res.ok) {
          throw new Error(`Failed to change model: ${res.status}`);
        }
        showNotification(`Model changed to ${newModel}`, 'success');
      } catch (err) {
        addActivityLog('error', `Failed to change model: ${err}`);
        showNotification('Failed to change model', 'error');
      }
    },
    [addActivityLog, showNotification],
  );

  const handleFileClick = (path: string) => {
    setFileToOpen(path);
    setCurrentView('files');
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInput(value);

    // Simple @ detection logic
    const lastAt = value.lastIndexOf('@');
    if (lastAt !== -1) {
      const query = value.substring(lastAt + 1);
      // Only show if no space after @ yet
      if (!query.includes(' ')) {
        setShowAutocomplete(true);
        setSelectedIndex(0);
        setAutocompleteError(null);

        // Cancel any pending request
        if (autocompleteAbortRef.current) {
          autocompleteAbortRef.current.abort();
        }

        // Clear previous debounce
        if (autocompleteDebounceRef.current) {
          clearTimeout(autocompleteDebounceRef.current);
        }

        // Debounce the search request (150ms)
        autocompleteDebounceRef.current = setTimeout(async () => {
          const abortController = new AbortController();
          autocompleteAbortRef.current = abortController;

          setAutocompleteLoading(true);

          try {
            const res = await fetch(
              `/api/files/search?q=${encodeURIComponent(query)}`,
              {
                signal: abortController.signal,
              },
            );

            if (!res.ok) {
              const errorData = await res.json().catch(() => ({}));
              if (
                res.status === 400 &&
                errorData.error?.includes('not initialized')
              ) {
                throw new Error('Server not ready. Please wait...');
              }
              throw new Error(
                errorData.error || `Search failed: ${res.status}`,
              );
            }

            const data = await res.json();
            if (!abortController.signal.aborted) {
              setSuggestedFiles(data.files || []);
              setAutocompleteError(null);
            }
          } catch (err) {
            if (err instanceof Error && err.name === 'AbortError') {
              // Request was cancelled, ignore
              return;
            }
            const errorMessage =
              err instanceof Error ? err.message : 'Search failed';
            if (!abortController.signal.aborted) {
              setAutocompleteError(errorMessage);
              setSuggestedFiles([]);
            }
          } finally {
            if (!abortController.signal.aborted) {
              setAutocompleteLoading(false);
            }
          }
        }, 150);

        return;
      }
    }
    // Cancel pending requests when autocomplete closes
    if (autocompleteAbortRef.current) {
      autocompleteAbortRef.current.abort();
    }
    if (autocompleteDebounceRef.current) {
      clearTimeout(autocompleteDebounceRef.current);
    }
    setShowAutocomplete(false);
    setSuggestedFiles([]);
    setAutocompleteError(null);
    setAutocompleteLoading(false);
  };

  const handleFileSelect = (fileName: string) => {
    const lastAt = input.lastIndexOf('@');
    const newValue = input.substring(0, lastAt) + '@' + fileName + ' ';
    setInput(newValue);
    setShowAutocomplete(false);

    // Refocus input
    // This is tricky with React state updates but basic functional requirement is met
  };

  // Helper to process text nodes for file links
  const processText = (text: string) => {
    // ... existing logic ...
    // Pattern: [Start of file: path]
    const parts = text.split(/(\[Start of file: .+?\])/g);
    return parts.map((part, i) => {
      const match = part.match(/\\\[Start of file: (.+?)\]/);
      if (match) {
        const path = match[1];
        return (
          <span
            key={i}
            style={{
              color: '#90caf9',
              textDecoration: 'underline',
              cursor: 'pointer',
            }}
            onClick={() => handleFileClick(path)}
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  return (
    <Layout
      currentView={currentView}
      onViewChange={setCurrentView}
      status={status}
      agentStatus={agentStatus}
      serverConnected={connected}
      onToggleDebug={() => setShowDebug(!showDebug)}
      activityLog={activityLog}
      onClearContext={handleClearContext}
      onOpenSessionBrowser={() => setShowSessionBrowser(true)}
      approvalMode={approvalMode}
      onToggleYoloMode={handleToggleYoloMode}
      availableModels={availableModels}
      onModelChange={handleModelChange}
    >
      {currentView === 'chat' && (
        <SubagentTabs visible={currentView === 'chat'} />
      )}
      {currentView === 'chat' && selectedItemId !== null ? (
        // Show tool detail view when a tool is selected from the sidebar
        <ToolDetailView />
      ) : currentView === 'chat' && subagentState.activeTabId !== null ? (
        // Show subagent view when a subagent tab is selected
        <SubagentView agentId={subagentState.activeTabId} />
      ) : currentView === 'chat' ? (
        <>
          <Box
            sx={{
              flexGrow: 1,
              overflowY: 'auto',
              mb: 0,
              px: { xs: 2, sm: 3, md: 4 },
              py: 3,
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            {messages.map((msg, idx) => (
              <Paper
                key={idx}
                elevation={0}
                sx={{
                  p: 2.5,
                  maxWidth: { xs: '95%', sm: '85%', md: '75%' },
                  alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  ml: msg.role === 'user' ? 'auto' : 0,
                  borderRadius: 2,
                  transition: 'all 0.2s ease',
                  ...(msg.role === 'user'
                    ? {
                        bgcolor: 'rgba(137, 180, 250, 0.15)',
                        border: '1px solid rgba(137, 180, 250, 0.3)',
                      }
                    : msg.role === 'system'
                      ? {
                          bgcolor: 'rgba(137, 220, 235, 0.1)',
                          borderLeft: '3px solid',
                          borderColor: 'info.main',
                          borderRadius: '0 8px 8px 0',
                        }
                      : {
                          bgcolor: '#181825',
                          border: '1px solid',
                          borderColor: 'divider',
                        }),
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    mb: 1.5,
                  }}
                >
                  <Box
                    sx={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      bgcolor:
                        msg.role === 'user'
                          ? 'primary.main'
                          : msg.role === 'system'
                            ? 'info.main'
                            : 'secondary.main',
                    }}
                  />
                  <Typography
                    variant="caption"
                    sx={{
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color:
                        msg.role === 'user'
                          ? 'primary.main'
                          : msg.role === 'system'
                            ? 'info.main'
                            : 'secondary.main',
                    }}
                  >
                    {msg.role === 'model' ? 'Assistant' : msg.role}
                  </Typography>
                </Box>
                <Typography component="div">
                  {/* We use a simplified renderer here. For full markdown support with custom components, 
                                we would need `rehype-react` or similar, but manual splitting works for this specific pattern */}
                  {msg.role === 'model' || msg.role === 'system' ? (
                    <ReactMarkdown
                      components={{
                        // Add spacing for paragraphs
                        p: ({ children }) => {
                          if (typeof children === 'string') {
                            return (
                              <Typography
                                sx={{
                                  mb: 1.5,
                                  lineHeight: 1.6,
                                  '&:last-child': { mb: 0 },
                                }}
                              >
                                {processText(children)}
                              </Typography>
                            );
                          }
                          if (Array.isArray(children)) {
                            return (
                              <Typography
                                component="div"
                                sx={{
                                  mb: 1.5,
                                  lineHeight: 1.6,
                                  '&:last-child': { mb: 0 },
                                }}
                              >
                                {children.map(
                                  (child: React.ReactNode, i: number) => {
                                    if (typeof child === 'string')
                                      return (
                                        <span key={i}>
                                          {processText(child)}
                                        </span>
                                      );
                                    return child;
                                  },
                                )}
                              </Typography>
                            );
                          }
                          return (
                            <Typography
                              sx={{
                                mb: 1.5,
                                lineHeight: 1.6,
                                '&:last-child': { mb: 0 },
                              }}
                            >
                              {children}
                            </Typography>
                          );
                        },

                        // Style headers
                        h1: ({ children }) => (
                          <Typography
                            variant="h5"
                            sx={{
                              fontWeight: 700,
                              mt: 3,
                              mb: 1.5,
                              color: 'primary.main',
                            }}
                          >
                            {children}
                          </Typography>
                        ),
                        h2: ({ children }) => (
                          <Typography
                            variant="h6"
                            sx={{
                              fontWeight: 700,
                              mt: 2.5,
                              mb: 1,
                              color: 'primary.light',
                            }}
                          >
                            {children}
                          </Typography>
                        ),
                        h3: ({ children }) => (
                          <Typography
                            variant="subtitle1"
                            sx={{
                              fontWeight: 700,
                              mt: 2,
                              mb: 0.5,
                              color: 'text.primary',
                            }}
                          >
                            {children}
                          </Typography>
                        ),

                        // Style lists
                        ul: ({ children }) => (
                          <Box
                            component="ul"
                            sx={{
                              pl: 3,
                              mb: 2,
                              '& li': { mb: 1 },
                              '&:last-child': { mb: 0 },
                            }}
                          >
                            {children}
                          </Box>
                        ),
                        ol: ({ children }) => (
                          <Box
                            component="ol"
                            sx={{
                              pl: 3,
                              mb: 2,
                              '& li': { mb: 1 },
                              '&:last-child': { mb: 0 },
                            }}
                          >
                            {children}
                          </Box>
                        ),
                        li: ({ children }) => (
                          <Typography component="li" variant="body1">
                            {children}
                          </Typography>
                        ),

                        // Blockquotes
                        blockquote: ({ children }) => (
                          <Box
                            sx={{
                              pl: 2,
                              py: 0.5,
                              my: 2,
                              borderLeft: '4px solid',
                              borderColor: 'divider',
                              color: 'text.secondary',
                              fontStyle: 'italic',
                              bgcolor: 'rgba(255, 255, 255, 0.03)',
                            }}
                          >
                            {children}
                          </Box>
                        ),

                        // Horizontal Rule
                        hr: () => (
                          <Box
                            component="hr"
                            sx={{
                              my: 3,
                              border: 0,
                              borderTop: '1px solid',
                              borderColor: 'divider',
                            }}
                          />
                        ),

                        // eslint-disable-next-line @typescript-eslint/no-unused-vars
                        code: ({ node, className, children, ...props }) => {
                          const match = /language-(\w+)/.exec(className || '');
                          const codeContent = String(children).replace(
                            /\n$/,
                            '',
                          );
                          const codeId = `code-${idx}-${match?.[1] || 'txt'}-${codeContent.length}`;
                          return match ? (
                            <Paper
                              variant="outlined"
                              sx={{
                                my: 2.5,
                                overflow: 'hidden',
                                borderRadius: 1.5,
                                border: '1px solid',
                                borderColor: 'divider',
                                bgcolor: '#0d1117',
                              }}
                            >
                              <Box
                                sx={{
                                  px: 2,
                                  py: 0.75,
                                  bgcolor: 'rgba(255, 255, 255, 0.05)',
                                  borderBottom: '1px solid',
                                  borderColor: 'divider',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                }}
                              >
                                <Typography
                                  variant="caption"
                                  sx={{
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    color: 'text.secondary',
                                    letterSpacing: '0.05em',
                                  }}
                                >
                                  {match[1]}
                                </Typography>
                                <Tooltip
                                  title={
                                    copiedCodeId === codeId
                                      ? 'Copied!'
                                      : 'Copy code'
                                  }
                                >
                                  <IconButton
                                    size="small"
                                    onClick={() =>
                                      copyToClipboard(codeContent, codeId)
                                    }
                                    sx={{
                                      p: 0.5,
                                      color: 'text.secondary',
                                      '&:hover': { color: 'primary.main' },
                                    }}
                                  >
                                    {copiedCodeId === codeId ? (
                                      <CheckIcon
                                        fontSize="small"
                                        color="success"
                                      />
                                    ) : (
                                      <CopyIcon fontSize="small" />
                                    )}
                                  </IconButton>
                                </Tooltip>
                              </Box>
                              <SyntaxHighlighter
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                {...(props as any)}
                                style={
                                  currentTheme === 'dark' ? vscDarkPlus : vs
                                }
                                language={match[1]}
                                PreTag="div"
                                customStyle={{
                                  margin: 0,
                                  padding: '16px',
                                  fontSize: '0.85rem',
                                  lineHeight: 1.5,
                                  backgroundColor: 'transparent',
                                }}
                              >
                                {codeContent}
                              </SyntaxHighlighter>
                            </Paper>
                          ) : (
                            <Box
                              component="code"
                              sx={{
                                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                padding: '0.2em 0.4em',
                                borderRadius: '4px',
                                fontFamily: 'monospace',
                                fontSize: '0.9em',
                                color: 'primary.light',
                              }}
                              {...props}
                            >
                              {children}
                            </Box>
                          );
                        },
                      }}
                    >
                      {msg.content}
                    </ReactMarkdown>
                  ) : (
                    <Typography sx={{ whiteSpace: 'pre-wrap' }}>
                      {msg.content}
                    </Typography>
                  )}
                </Typography>
              </Paper>
            ))}

            {/* Thinking Panel - Collapsible thinking bouts */}
            <ThinkingPanel />

            {isProcessing && messages[messages.length - 1]?.role === 'user' && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  p: 2,
                  opacity: 0.7,
                }}
              >
                <CircularProgress size={16} />
                <Typography variant="body2" color="text.secondary">
                  {loadingPhrase}
                </Typography>
              </Box>
            )}
            <div ref={messagesEndRef} />
          </Box>
          <Box
            sx={{
              position: 'relative',
              p: 2,
              pt: 1,
              borderTop: '1px solid rgba(0, 0, 0, 0.12)',
              mt: 'auto',
            }}
          >
            {isProcessing && (
              <LinearProgress
                sx={{ position: 'absolute', top: 0, left: 0, right: 0 }}
              />
            )}

            {/* Image error display */}
            {imageError && (
              <Box sx={{ mb: 1, color: 'error.main', fontSize: '0.8rem' }}>
                {imageError}
              </Box>
            )}

            {/* Attached images preview */}
            <ImageAttachmentList
              images={attachedImages}
              onRemove={removeImage}
            />

            {/* Hidden file input for image upload */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileInputChange}
              accept="image/jpeg,image/png,image/gif,image/webp"
              multiple
              style={{ display: 'none' }}
            />

            <TextField
              ref={inputRef}
              fullWidth
              variant="outlined"
              placeholder={connected ? 'Type a message...' : 'Connecting...'}
              value={input}
              disabled={!connected}
              onChange={handleInputChange}
              onPaste={(e) => {
                // Handle paste for images
                if (modelCapabilities.multimodal) {
                  void handlePaste(e);
                }
              }}
              onKeyDown={(e) => {
                if (showAutocomplete && suggestedFiles.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedIndex((prev) =>
                      prev < suggestedFiles.length - 1 ? prev + 1 : 0,
                    );
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedIndex((prev) =>
                      prev > 0 ? prev - 1 : suggestedFiles.length - 1,
                    );
                    return;
                  }
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    handleFileSelect(suggestedFiles[selectedIndex]);
                    return;
                  }
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleFileSelect(suggestedFiles[selectedIndex]);
                    return;
                  }
                }

                if (e.key === 'Enter' && !e.shiftKey) {
                  void handleSend();
                }
                if (e.key === 'Escape') {
                  setShowAutocomplete(false);
                }
              }}
              multiline
              maxRows={4}
              InputProps={{
                endAdornment: (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {/* Image upload button - only show for multimodal models */}
                    {modelCapabilities.multimodal && (
                      <ImageUploadButton
                        onClick={openFilePicker}
                        disabled={!connected || isProcessing}
                        imageCount={attachedImages.length}
                        isProcessing={isImageProcessing}
                        canAddMore={canAddMore}
                        visible={true}
                      />
                    )}
                    {isProcessing ? (
                      <IconButton
                        onClick={handleStop}
                        color="error"
                        title="Stop generating"
                      >
                        <StopIcon />
                      </IconButton>
                    ) : (
                      <IconButton
                        onClick={() => void handleSend()}
                        color="primary"
                        disabled={
                          (!input.trim() && attachedImages.length === 0) ||
                          !connected
                        }
                        title="Send message"
                      >
                        <SendIcon />
                      </IconButton>
                    )}
                  </Box>
                ),
              }}
            />
            <Popper
              open={
                showAutocomplete &&
                (suggestedFiles.length > 0 ||
                  autocompleteLoading ||
                  autocompleteError !== null)
              }
              anchorEl={inputRef.current}
              placement="top-start"
              style={{ zIndex: 1300, width: inputRef.current?.clientWidth }}
            >
              <Paper elevation={3} sx={{ maxHeight: 200, overflow: 'auto' }}>
                {autocompleteLoading ? (
                  <Box
                    sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 2 }}
                  >
                    <CircularProgress size={16} />
                    <Typography variant="body2" color="text.secondary">
                      Searching files...
                    </Typography>
                  </Box>
                ) : autocompleteError ? (
                  <Box sx={{ p: 2 }}>
                    <Typography variant="body2" color="error">
                      {autocompleteError}
                    </Typography>
                  </Box>
                ) : suggestedFiles.length === 0 ? (
                  <Box sx={{ p: 2 }}>
                    <Typography variant="body2" color="text.secondary">
                      No files found
                    </Typography>
                  </Box>
                ) : (
                  <List dense>
                    {suggestedFiles.map((file, index) => (
                      <ListItemButton
                        key={file}
                        selected={index === selectedIndex}
                        onClick={() => handleFileSelect(file)}
                        ref={(el) => {
                          if (index === selectedIndex) {
                            el?.scrollIntoView({
                              block: 'nearest',
                              behavior: 'smooth',
                            });
                          }
                        }}
                      >
                        <ListItemText primary={file} />
                      </ListItemButton>
                    ))}
                  </List>
                )}
              </Paper>
            </Popper>
          </Box>
        </>
      ) : null}
      {currentView === 'files' && (
        <FileViewer
          initialFile={fileToOpen}
          onCloseFile={() => setFileToOpen(null)}
        />
      )}
      {currentView === 'settings' && <SettingsView />}

      {pendingToolCall && (
        <ConfirmationDialog
          open={!!pendingToolCall}
          toolName={pendingToolCall.request.name}
          args={pendingToolCall.request.args}
          confirmationDetails={pendingToolCall.confirmationDetails}
          onConfirm={handleToolConfirm}
          onCancel={handleToolDeny}
          onAlwaysApprove={handleToolAlwaysApprove}
        />
      )}

      <DebugDrawer
        open={showDebug}
        onClose={() => setShowDebug(false)}
        logs={logs}
        onClearLogs={() => setLogs([])}
      />

      <SessionBrowser
        open={showSessionBrowser}
        onClose={() => setShowSessionBrowser(false)}
        onSessionResume={(
          resumedMessages: Array<{ role: string; content: string }>,
        ) => {
          setMessages(resumedMessages);
          setToolCalls([]);
          addActivityLog('info', 'Session resumed');
          showNotification(
            `Session restored with ${resumedMessages.length} messages`,
            'success',
          );
        }}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <NotificationProvider>
        <SubagentProvider>
          <ThinkingProvider>
            <ToolPanelProvider>
              <AppContent />
              <NotificationStack />
            </ToolPanelProvider>
          </ThinkingProvider>
        </SubagentProvider>
      </NotificationProvider>
    </ThemeProvider>
  );
}
