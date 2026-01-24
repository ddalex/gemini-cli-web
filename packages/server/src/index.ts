/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import cors from 'cors';
import { createServer, type Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ToolCallRequestInfo,
  ToolCall,
  ConversationRecord,
  MessageRecord,
} from '@google/gemini-cli-core';

/**
 * Tracked tool call interface for broadcasting to Web UI
 */
interface TrackedToolCallForBroadcast {
  status: string;
  request: {
    callId: string;
    name: string;
    args: Record<string, unknown>;
  };
  confirmationDetails?: {
    type?: string;
    title?: string;
    command?: string;
    fileDiff?: unknown;
    fileName?: string;
  };
}
import {
  Config,
  GeminiChat,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GEMINI_FLASH_MODEL,
  PREVIEW_GEMINI_MODEL,
  PREVIEW_GEMINI_FLASH_MODEL,
  VALID_GEMINI_MODELS,
  CoreToolScheduler,
  ApprovalMode,
  AuthType,
  flatMapTextParts,
  processSingleFileContent,
  debugLogger,
  ToolConfirmationOutcome,
  refreshServerHierarchicalMemory,
  FileSearchFactory,
  getCoreSystemPrompt,
  SESSION_FILE_PREFIX,
  partListUnionToString,
  createPolicyEngineConfig,
} from '@google/gemini-cli-core';
import type { PartUnion } from '@google/genai';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================================
// Server Options Interface
// ============================================================================

export interface GeminiServerOptions {
  port?: number;
  chatInstance?: GeminiChat;
  configInstance?: Config;
  onClientInput?: (message: string) => void;
  onAbortRequest?: () => void;
  onToolConfirmation?: (
    callId: string,
    outcome: ToolConfirmationOutcome,
  ) => void;
  /** Path to the web dist folder. If not provided, uses default relative path. */
  webDistPath?: string;
}

// ============================================================================
// Activity Log Storage
// ============================================================================

interface ActivityLogEntry {
  type: string;
  content: unknown;
  callId?: string;
  timestamp: string;
  level?: string;
  message?: string;
}

// ============================================================================
// Session Management Types
// ============================================================================

interface SessionInfo {
  id: string;
  file: string;
  fileName: string;
  startTime: string;
  lastUpdated: string;
  messageCount: number;
  displayName: string;
  firstUserMessage: string;
  isCurrentSession: boolean;
  index: number;
  summary?: string;
}

// ============================================================================
// Subagent Tracking
// ============================================================================

interface ActiveSubagent {
  agentId: string;
  agentName: string;
  toolCallId: string;
  startTime: string;
  status: 'running' | 'completed' | 'error';
}

// ============================================================================
// GeminiServer Class
// ============================================================================

export class GeminiServer {
  private options: GeminiServerOptions;
  private app: express.Application;
  private server: HttpServer | null = null;
  private wss: WebSocketServer | null = null;
  private actualPort: number = 0;

  // State for standalone mode
  private config: Config | null = null;
  private chat: GeminiChat | null = null;
  private activeScheduler: CoreToolScheduler | null = null;
  private activityLog: ActivityLogEntry[] = [];
  private activeSubagents = new Map<string, ActiveSubagent>();

  // Track if we're in passive mode (CLI controls chat)
  private isPassiveMode: boolean = false;

  // Original debugLogger methods for patching
  private originalLog: typeof debugLogger.log | null = null;
  private originalWarn: typeof debugLogger.warn | null = null;
  private originalError: typeof debugLogger.error | null = null;
  private originalDebug: typeof debugLogger.debug | null = null;

  constructor(options: GeminiServerOptions = {}) {
    this.options = {
      port: options.port ?? 3901,
      ...options,
    };

    // Determine passive mode based on provided instances
    this.isPassiveMode = !!(options.chatInstance || options.configInstance);

    // Use provided instances if available
    if (options.configInstance) {
      this.config = options.configInstance;
    }
    if (options.chatInstance) {
      this.chat = options.chatInstance;
    }

    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
    this.patchDebugLogger();
  }

  private patchDebugLogger(): void {
    // Store original methods
    this.originalLog = debugLogger.log.bind(debugLogger);
    this.originalWarn = debugLogger.warn.bind(debugLogger);
    this.originalError = debugLogger.error.bind(debugLogger);
    this.originalDebug = debugLogger.debug.bind(debugLogger);

    const broadcastLog = (level: string, args: unknown[]) => {
      const message = args
        .map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a)))
        .join(' ');

      const timestamp = new Date().toISOString();
      const logEntry: ActivityLogEntry = {
        type: 'log',
        level,
        message,
        timestamp,
        content: message,
      };
      this.activityLog.push(logEntry);
      this.broadcast('log', logEntry);
    };

    debugLogger.log = (...args) => {
      this.originalLog?.(...args);
      broadcastLog('info', args);
    };
    debugLogger.warn = (...args) => {
      this.originalWarn?.(...args);
      broadcastLog('warn', args);
    };
    debugLogger.error = (...args) => {
      this.originalError?.(...args);
      broadcastLog('error', args);
    };
    debugLogger.debug = (...args) => {
      this.originalDebug?.(...args);
      broadcastLog('debug', args);
    };
  }

  private setupMiddleware(): void {
    this.app.use(cors());
    this.app.use(express.json());
  }

  private requireInit = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    if (!this.config || !this.chat) {
      debugLogger.log(
        `[Server] requireInit failed: config=${!!this.config}, chat=${!!this.chat}, passiveMode=${this.isPassiveMode}`,
      );
      res.status(400).json({ error: 'Agent not initialized' });
      return;
    }
    next();
  };

  // Middleware that only requires config (for passive mode where chat is managed by CLI)
  private requireConfig = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    if (!this.config) {
      debugLogger.log(
        `[Server] requireConfig failed: config=${!!this.config}, passiveMode=${this.isPassiveMode}`,
      );
      res.status(400).json({ error: 'Agent not initialized (no config)' });
      return;
    }
    next();
  };

  private setupRoutes(): void {
    // Health check
    this.app.get('/api/health', (req, res) => {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        passiveMode: this.isPassiveMode,
      });
    });

    // Initialize agent
    this.app.post('/api/agent/init', async (req, res) => {
      try {
        // If agent is already initialized, just return the current status
        if (this.config && this.chat) {
          debugLogger.log(
            'Agent already initialized, returning existing session.',
          );
          res.json({
            status: 'initialized',
            sessionId: this.config.getSessionId(),
            projectRoot: this.config.getTargetDir(),
            passiveMode: this.isPassiveMode,
          });
          return;
        }

        // In passive mode, we don't initialize - CLI does
        if (this.isPassiveMode) {
          res.json({
            status: 'passive',
            message: 'Server is in passive mode, CLI controls initialization',
          });
          return;
        }

        // Standalone mode initialization
        const { cwd, model, authType } = req.body;
        const sessionId = randomUUID();

        const projectRoot =
          cwd ||
          process.env.GEMINI_PROJECT_ROOT ||
          process.env.INIT_CWD ||
          process.cwd();

        debugLogger.log(`Initializing agent with targetDir: ${projectRoot}`);

        const policyEngineConfig = await createPolicyEngineConfig(
          {},
          ApprovalMode.DEFAULT,
        );

        debugLogger.log(
          `Loaded ${policyEngineConfig.rules?.length || 0} policy rules`,
        );

        this.config = new Config({
          sessionId,
          targetDir: projectRoot,
          model: model || PREVIEW_GEMINI_MODEL,
          debugMode: true,
          cwd: projectRoot,
          approvalMode: ApprovalMode.DEFAULT,
          interactive: true,
          policyEngineConfig,
          geminiMdFileCount: 0,
          geminiMdFilePaths: [],
        });

        await this.config.initialize();
        await refreshServerHierarchicalMemory(this.config);

        const selectedAuthType = (authType as AuthType) || AuthType.USE_GEMINI;
        await this.config.refreshAuth(selectedAuthType);

        this.chat = new GeminiChat(this.config);
        const systemPrompt = getCoreSystemPrompt(
          this.config,
          this.config.getUserMemory(),
        );
        this.chat.setSystemInstruction(systemPrompt);

        const toolRegistry = this.config.getToolRegistry();
        const tools = [
          { functionDeclarations: toolRegistry.getFunctionDeclarations() },
        ];
        this.chat.setTools(tools);

        res.json({ status: 'initialized', sessionId, projectRoot });
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        debugLogger.error('Init error:', error);
        res.status(500).json({ error: errorMessage });
      }
    });

    // Chat history
    this.app.get('/api/chat/history', this.requireInit, (req, res) => {
      try {
        const history = this.chat!.getHistory();
        res.json({ history });
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        res.status(500).json({ error: errorMessage });
      }
    });

    this.app.post('/api/chat/clear', this.requireInit, (req, res) => {
      try {
        this.chat!.clearHistory();
        res.json({ status: 'cleared' });
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        res.status(500).json({ error: errorMessage });
      }
    });

    // Activity log
    this.app.get('/api/activity/log', this.requireInit, (req, res) => {
      res.json({ log: this.activityLog });
    });

    // Approval Mode endpoints
    this.app.get('/api/approval-mode', this.requireConfig, (req, res) => {
      res.json({
        mode: this.config!.getApprovalMode(),
        modes: Object.values(ApprovalMode),
      });
    });

    this.app.post('/api/approval-mode', this.requireConfig, (req, res) => {
      const { mode } = req.body;

      if (!Object.values(ApprovalMode).includes(mode)) {
        res.status(400).json({ error: `Invalid approval mode: ${mode}` });
        return;
      }

      this.config!.setApprovalMode(mode as ApprovalMode);
      debugLogger.log(`Approval mode changed to: ${mode}`);

      this.broadcast('approval_mode_changed', { mode });
      res.json({ success: true, mode });
    });

    // Model Management endpoints
    this.app.get('/api/models', this.requireConfig, (req, res) => {
      const availableModels = [
        {
          id: PREVIEW_GEMINI_MODEL,
          name: 'Gemini 3 Pro Preview',
          category: 'preview',
        },
        {
          id: PREVIEW_GEMINI_FLASH_MODEL,
          name: 'Gemini 3 Flash Preview',
          category: 'preview',
        },
        {
          id: DEFAULT_GEMINI_MODEL,
          name: 'Gemini 2.5 Pro',
          category: 'stable',
        },
        {
          id: DEFAULT_GEMINI_FLASH_MODEL,
          name: 'Gemini 2.5 Flash',
          category: 'stable',
        },
      ];

      res.json({
        currentModel: this.config!.getModel(),
        models: availableModels,
      });
    });

    this.app.post('/api/model', this.requireConfig, (req, res) => {
      const { model } = req.body;

      if (!model || !VALID_GEMINI_MODELS.has(model)) {
        res.status(400).json({
          error: `Invalid model: ${model}`,
          validModels: Array.from(VALID_GEMINI_MODELS),
        });
        return;
      }

      this.config!.setModel(model);
      debugLogger.log(`Model changed to: ${model}`);

      this.broadcast('model_changed', { model });
      this.broadcastStatus();
      res.json({ success: true, model });
    });

    // Model capabilities endpoint
    this.app.get('/api/model/capabilities', this.requireConfig, (req, res) => {
      const currentModel = this.config!.getModel();

      // All Gemini models support multimodal input
      const capabilities = {
        model: currentModel,
        multimodal: true, // All Gemini models support image input
        supportsImages: true,
        supportsAudio: false, // For future expansion
        supportsVideo: false, // For future expansion
        maxImages: 16, // Gemini supports up to 16 images per request
      };

      res.json(capabilities);
    });

    // Client logging
    this.app.post('/api/telemetry/client-log', (req, res) => {
      const { level, message, timestamp } = req.body;
      const prefix = `[CLIENT-${level.toUpperCase()}]`;

      if (level === 'error') {
        debugLogger.error(prefix, message);
      } else {
        debugLogger.log(prefix, message);
      }

      this.activityLog.push({
        type: 'client_log',
        level,
        message,
        timestamp,
        content: message,
      });

      res.json({ status: 'ok' });
    });

    // File endpoints
    this.setupFileRoutes();

    // Session endpoints
    this.setupSessionRoutes();

    // Serve static files from the React app
    const webDistPath =
      this.options.webDistPath || path.join(__dirname, '../../web/dist');
    this.app.use(express.static(webDistPath));

    // Catchall handler for SPA
    this.app.get('*', (req, res) => {
      res.sendFile(path.join(webDistPath, 'index.html'));
    });
  }

  private setupFileRoutes(): void {
    // Helper for recursive file listing
    const getFilesRecursively = async (
      dir: string,
      rootDir: string,
    ): Promise<Array<{ name: string; isDirectory: boolean; path: string }>> => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      const results: Array<{
        name: string;
        isDirectory: boolean;
        path: string;
      }> = [];

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.relative(rootDir, fullPath);

        if (entry.isDirectory()) {
          if (
            [
              'node_modules',
              '.git',
              'dist',
              'build',
              '.next',
              'coverage',
              '.gemini',
            ].includes(entry.name)
          )
            continue;
          results.push(...(await getFilesRecursively(fullPath, rootDir)));
        } else {
          results.push({
            name: relPath,
            isDirectory: false,
            path: relPath,
          });
        }
      }
      return results;
    };

    this.app.get('/api/files/list', this.requireConfig, async (req, res) => {
      try {
        const { path: dirPath, recursive } = req.query;

        if (recursive === 'true') {
          const files = await getFilesRecursively(
            this.config!.getTargetDir(),
            this.config!.getTargetDir(),
          );
          res.json({ files });
          return;
        }

        const targetPath = dirPath
          ? path.resolve(this.config!.getTargetDir(), String(dirPath))
          : this.config!.getTargetDir();

        const entries = await fs.readdir(targetPath, { withFileTypes: true });
        const files = await Promise.all(
          entries.map(async (e) => {
            const filePath = path.join(targetPath, e.name);
            let stats;
            try {
              stats = await fs.stat(filePath);
            } catch {
              stats = { size: 0, mtime: new Date(0) };
            }
            return {
              name: e.name,
              isDirectory: e.isDirectory(),
              path: path.relative(this.config!.getTargetDir(), filePath),
              size: stats.size,
              mtime: stats.mtime,
              type: e.isDirectory()
                ? 'directory'
                : path.extname(e.name).slice(1) || 'file',
            };
          }),
        );

        const { sort = 'name', order = 'asc' } = req.query;

        files.sort((a, b) => {
          let comparison = 0;
          if (a.isDirectory !== b.isDirectory) {
            return a.isDirectory ? -1 : 1;
          }

          switch (sort) {
            case 'size':
              comparison = a.size - b.size;
              break;
            case 'date':
              comparison = a.mtime.getTime() - b.mtime.getTime();
              break;
            case 'type':
              comparison = a.type.localeCompare(b.type);
              break;
            case 'name':
            default:
              comparison = a.name.localeCompare(b.name);
          }

          return order === 'desc' ? -comparison : comparison;
        });

        res.json({ files });
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        res.status(500).json({ error: errorMessage });
      }
    });

    this.app.get('/api/files/content', this.requireConfig, async (req, res) => {
      try {
        const { path: filePath } = req.query;
        if (!filePath) {
          res.status(400).json({ error: 'Path required' });
          return;
        }

        const absPath = path.resolve(
          this.config!.getTargetDir(),
          String(filePath),
        );
        const content = await fs.readFile(absPath, 'utf-8');

        res.json({ content });
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        res.status(500).json({ error: errorMessage });
      }
    });

    this.app.get('/api/files/search', this.requireConfig, async (req, res) => {
      try {
        const { q } = req.query;
        const query = String(q || '').toLowerCase();

        if (!query) {
          res.json({ files: [] });
          return;
        }

        const getFilesRecursivelyLocal = async (
          dir: string,
          rootDir: string,
        ): Promise<
          Array<{ name: string; isDirectory: boolean; path: string }>
        > => {
          const entries = await fs.readdir(dir, { withFileTypes: true });
          const results: Array<{
            name: string;
            isDirectory: boolean;
            path: string;
          }> = [];

          for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            const relPath = path.relative(rootDir, fullPath);

            if (entry.isDirectory()) {
              if (
                [
                  'node_modules',
                  '.git',
                  'dist',
                  'build',
                  '.next',
                  'coverage',
                  '.gemini',
                ].includes(entry.name)
              )
                continue;
              results.push(
                ...(await getFilesRecursivelyLocal(fullPath, rootDir)),
              );
            } else {
              results.push({
                name: relPath,
                isDirectory: false,
                path: relPath,
              });
            }
          }
          return results;
        };

        const allFiles = await getFilesRecursivelyLocal(
          this.config!.getTargetDir(),
          this.config!.getTargetDir(),
        );

        const MAX_RESULTS = 50;
        const results: string[] = [];

        for (const f of allFiles) {
          if (results.length >= MAX_RESULTS) break;

          const nameLower = f.name.toLowerCase();
          if (nameLower.includes(query)) {
            results.push(f.name);
          }
        }

        res.json({ files: results });
      } catch (error: unknown) {
        debugLogger.error('Search error:', error);
        res.status(500).json({ error: String(error) });
      }
    });

    this.app.post(
      '/api/files/content',
      this.requireConfig,
      async (req, res) => {
        try {
          const { path: filePath, content } = req.body;
          if (!filePath || content === undefined) {
            res.status(400).json({ error: 'Path and content required' });
            return;
          }

          const absPath = path.resolve(this.config!.getTargetDir(), filePath);
          await fs.writeFile(absPath, content);

          res.json({ status: 'ok' });
        } catch (error: unknown) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          res.status(500).json({ error: errorMessage });
        }
      },
    );
  }

  private setupSessionRoutes(): void {
    const hasUserOrAssistantMessage = (messages: MessageRecord[]): boolean =>
      messages.some((msg) => msg.type === 'user' || msg.type === 'gemini');

    const cleanMessage = (message: string): string =>
      message
        .replace(/\n+/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/[^\x20-\x7E]+/g, '')
        .trim();

    const extractFirstUserMessage = (messages: MessageRecord[]): string => {
      const userMessage = messages
        .filter((msg) => {
          const content = partListUnionToString(msg.content);
          return (
            !content.startsWith('/') &&
            !content.startsWith('?') &&
            content.trim().length > 0
          );
        })
        .find((msg) => msg.type === 'user');

      if (!userMessage) {
        const firstMsg = messages.find((msg) => msg.type === 'user');
        if (!firstMsg) return 'Empty conversation';
        return cleanMessage(partListUnionToString(firstMsg.content));
      }
      return cleanMessage(partListUnionToString(userMessage.content));
    };

    const formatRelativeTime = (timestamp: string): string => {
      const now = new Date();
      const time = new Date(timestamp);
      const diffMs = now.getTime() - time.getTime();
      const diffSeconds = Math.floor(diffMs / 1000);
      const diffMinutes = Math.floor(diffSeconds / 60);
      const diffHours = Math.floor(diffMinutes / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffDays > 0) {
        return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
      } else if (diffHours > 0) {
        return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
      } else if (diffMinutes > 0) {
        return `${diffMinutes} minute${diffMinutes === 1 ? '' : 's'} ago`;
      } else {
        return 'Just now';
      }
    };

    const getSessionsDir = async (): Promise<string> => {
      if (!this.config) {
        throw new Error('Config not initialized');
      }
      return path.join(this.config.storage.getProjectTempDir(), 'chats');
    };

    const listSessionFiles = async (
      chatsDir: string,
      currentSessionId?: string,
    ): Promise<SessionInfo[]> => {
      try {
        const files = await fs.readdir(chatsDir);
        const sessionFiles = files
          .filter(
            (f) => f.startsWith(SESSION_FILE_PREFIX) && f.endsWith('.json'),
          )
          .sort();

        const sessions: SessionInfo[] = [];

        for (const file of sessionFiles) {
          const filePath = path.join(chatsDir, file);
          try {
            const content: ConversationRecord = JSON.parse(
              await fs.readFile(filePath, 'utf8'),
            );

            if (
              !content.sessionId ||
              !content.messages ||
              !Array.isArray(content.messages) ||
              !content.startTime ||
              !content.lastUpdated
            ) {
              continue;
            }

            if (!hasUserOrAssistantMessage(content.messages)) {
              continue;
            }

            const firstUserMessage = extractFirstUserMessage(content.messages);
            const isCurrentSession = currentSessionId
              ? file.includes(currentSessionId.slice(0, 8))
              : false;

            sessions.push({
              id: content.sessionId,
              file: file.replace('.json', ''),
              fileName: file,
              startTime: content.startTime,
              lastUpdated: content.lastUpdated,
              messageCount: content.messages.length,
              displayName: content.summary || firstUserMessage,
              firstUserMessage,
              isCurrentSession,
              index: 0,
              summary: content.summary,
            });
          } catch {
            continue;
          }
        }

        const uniqueSessionsMap = new Map<string, SessionInfo>();
        for (const session of sessions) {
          if (
            !uniqueSessionsMap.has(session.id) ||
            new Date(session.lastUpdated).getTime() >
              new Date(uniqueSessionsMap.get(session.id)!.lastUpdated).getTime()
          ) {
            uniqueSessionsMap.set(session.id, session);
          }
        }

        const uniqueSessions = Array.from(uniqueSessionsMap.values());
        uniqueSessions.sort(
          (a, b) =>
            new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
        );
        uniqueSessions.forEach((session, index) => {
          session.index = index + 1;
        });

        return uniqueSessions;
      } catch (error) {
        if (
          error instanceof Error &&
          'code' in error &&
          (error as NodeJS.ErrnoException).code === 'ENOENT'
        ) {
          return [];
        }
        throw error;
      }
    };

    // List all sessions
    this.app.get('/api/sessions', this.requireConfig, async (req, res) => {
      try {
        const chatsDir = await getSessionsDir();
        const sessions = await listSessionFiles(
          chatsDir,
          this.config!.getSessionId(),
        );

        res.json({
          sessions: sessions.map((s) => ({
            id: s.id,
            displayName: s.displayName,
            firstUserMessage: s.firstUserMessage,
            messageCount: s.messageCount,
            startTime: s.startTime,
            lastUpdated: s.lastUpdated,
            relativeTime: formatRelativeTime(s.lastUpdated),
            isCurrentSession: s.isCurrentSession,
            index: s.index,
            summary: s.summary,
          })),
        });
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        debugLogger.error('Failed to list sessions:', error);
        res.status(500).json({ error: errorMessage });
      }
    });

    // Get a specific session
    this.app.get(
      '/api/sessions/:sessionId',
      this.requireConfig,
      async (req, res) => {
        try {
          const { sessionId } = req.params;
          const chatsDir = await getSessionsDir();
          const sessions = await listSessionFiles(
            chatsDir,
            this.config!.getSessionId(),
          );

          let session: SessionInfo | undefined;
          const index = parseInt(sessionId, 10);

          if (!isNaN(index) && index > 0 && index <= sessions.length) {
            session = sessions[index - 1];
          } else {
            session = sessions.find((s) => s.id === sessionId);
          }

          if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
          }

          const sessionPath = path.join(chatsDir, session.fileName);
          const sessionData: ConversationRecord = JSON.parse(
            await fs.readFile(sessionPath, 'utf8'),
          );

          res.json({
            session: {
              id: session.id,
              displayName: session.displayName,
              firstUserMessage: session.firstUserMessage,
              messageCount: session.messageCount,
              startTime: session.startTime,
              lastUpdated: session.lastUpdated,
              relativeTime: formatRelativeTime(session.lastUpdated),
              isCurrentSession: session.isCurrentSession,
              index: session.index,
              summary: session.summary,
            },
            messages: sessionData.messages.map((msg) => ({
              id: msg.id,
              type: msg.type,
              content: partListUnionToString(msg.content),
              timestamp: msg.timestamp,
            })),
          });
        } catch (error: unknown) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          debugLogger.error('Failed to get session:', error);
          res.status(500).json({ error: errorMessage });
        }
      },
    );

    // Resume a session
    this.app.post(
      '/api/sessions/:sessionId/resume',
      this.requireInit,
      async (req, res) => {
        try {
          const { sessionId } = req.params;
          const chatsDir = await getSessionsDir();
          const sessions = await listSessionFiles(
            chatsDir,
            this.config!.getSessionId(),
          );

          let session: SessionInfo | undefined;

          if (sessionId === 'latest') {
            session = sessions[sessions.length - 1];
          } else {
            const index = parseInt(sessionId, 10);
            if (!isNaN(index) && index > 0 && index <= sessions.length) {
              session = sessions[index - 1];
            } else {
              session = sessions.find((s) => s.id === sessionId);
            }
          }

          if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
          }

          const sessionPath = path.join(chatsDir, session.fileName);
          const sessionData: ConversationRecord = JSON.parse(
            await fs.readFile(sessionPath, 'utf8'),
          );

          this.chat!.clearHistory();

          for (const msg of sessionData.messages) {
            const parts = Array.isArray(msg.content)
              ? msg.content.map((p) =>
                  typeof p === 'string' ? { text: p } : p,
                )
              : [{ text: String(msg.content) }];

            if (msg.type === 'user') {
              this.chat!.addHistory({
                role: 'user',
                parts,
              });
            } else if (msg.type === 'gemini') {
              this.chat!.addHistory({
                role: 'model',
                parts,
              });
            }
          }

          debugLogger.log(`Resumed session: ${session.displayName}`);

          res.json({
            status: 'resumed',
            session: {
              id: session.id,
              displayName: session.displayName,
              messageCount: session.messageCount,
            },
            messages: sessionData.messages.map((msg) => ({
              id: msg.id,
              type: msg.type,
              content: partListUnionToString(msg.content),
              timestamp: msg.timestamp,
            })),
          });
        } catch (error: unknown) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          debugLogger.error('Failed to resume session:', error);
          res.status(500).json({ error: errorMessage });
        }
      },
    );

    // Delete a session
    this.app.delete(
      '/api/sessions/:sessionId',
      this.requireConfig,
      async (req, res) => {
        try {
          const { sessionId } = req.params;
          const chatsDir = await getSessionsDir();
          const sessions = await listSessionFiles(
            chatsDir,
            this.config!.getSessionId(),
          );

          let session: SessionInfo | undefined;
          const index = parseInt(sessionId, 10);

          if (!isNaN(index) && index > 0 && index <= sessions.length) {
            session = sessions[index - 1];
          } else {
            session = sessions.find((s) => s.id === sessionId);
          }

          if (!session) {
            res.status(404).json({ error: 'Session not found' });
            return;
          }

          if (session.isCurrentSession) {
            res
              .status(400)
              .json({ error: 'Cannot delete the current active session' });
            return;
          }

          const sessionPath = path.join(chatsDir, session.fileName);
          await fs.unlink(sessionPath);

          debugLogger.log(`Deleted session: ${session.displayName}`);

          res.json({
            status: 'deleted',
            session: {
              id: session.id,
              displayName: session.displayName,
            },
          });
        } catch (error: unknown) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          debugLogger.error('Failed to delete session:', error);
          res.status(500).json({ error: errorMessage });
        }
      },
    );

    // Save current session
    this.app.post('/api/sessions/save', this.requireInit, async (req, res) => {
      try {
        const history = this.chat!.getHistory();

        if (history.length === 0) {
          res.status(400).json({ error: 'No messages to save' });
          return;
        }

        const chatsDir = await getSessionsDir();
        await fs.mkdir(chatsDir, { recursive: true });

        const sessionId = this.config!.getSessionId();
        const timestamp = new Date()
          .toISOString()
          .slice(0, 16)
          .replace(/:/g, '-');
        const filename = `${SESSION_FILE_PREFIX}${timestamp}-${sessionId.slice(0, 8)}.json`;
        const sessionPath = path.join(chatsDir, filename);

        const messages: MessageRecord[] = history.map((content) => ({
          id: randomUUID(),
          timestamp: new Date().toISOString(),
          type: content.role === 'user' ? 'user' : 'gemini',
          content: content.parts || [],
        }));

        const conversationRecord: ConversationRecord = {
          sessionId,
          projectHash: '',
          startTime: new Date().toISOString(),
          lastUpdated: new Date().toISOString(),
          messages,
        };

        await fs.writeFile(
          sessionPath,
          JSON.stringify(conversationRecord, null, 2),
        );

        debugLogger.log(`Session saved to: ${filename}`);

        res.json({
          status: 'saved',
          sessionId,
          file: filename,
        });
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        debugLogger.error('Failed to save session:', error);
        res.status(500).json({ error: errorMessage });
      }
    });
  }

  private setupWebSocket(): void {
    if (!this.server) return;

    this.wss = new WebSocketServer({ server: this.server });

    this.wss.on('connection', (ws) => {
      debugLogger.log('Client connected');
      const sessionAbortController = new AbortController();
      const connectionId = randomUUID();

      ws.on('close', () => {
        debugLogger.log('Client disconnected');
        sessionAbortController.abort();
        for (const [key] of this.activeSubagents.entries()) {
          if (key.startsWith(connectionId)) {
            this.activeSubagents.delete(key);
          }
        }
      });

      // Send initial status if config is ready
      if (this.config) {
        debugLogger.log(
          `[Server] New WS connection, passiveMode=${this.isPassiveMode}, hasChat=${!!this.chat}`,
        );

        // Send status (works with just config)
        this.sendStatusToClient(ws);

        // Model capabilities (all Gemini models support multimodal)
        const modelCapabilities = {
          multimodal: true,
          supportsImages: true,
          maxImages: 16,
        };

        // In passive mode, send initial sync with config info
        if (this.isPassiveMode) {
          const history = this.chat?.getHistory() || [];
          ws.send(
            JSON.stringify({
              type: 'initial_sync',
              history,
              model: this.config.getModel(),
              approvalMode: this.config.getApprovalMode(),
              projectRoot: this.config.getTargetDir(),
              sessionId: this.config.getSessionId(),
              passiveMode: true,
              modelCapabilities,
            }),
          );
          debugLogger.log(
            `[Server] Sent initial_sync with ${history.length} history items`,
          );
        } else if (this.chat) {
          // Standalone mode with chat
          const history = this.chat.getHistory();
          ws.send(
            JSON.stringify({
              type: 'initial_sync',
              history,
              model: this.config.getModel(),
              approvalMode: this.config.getApprovalMode(),
              projectRoot: this.config.getTargetDir(),
              sessionId: this.config.getSessionId(),
              passiveMode: false,
              modelCapabilities,
            }),
          );
        }
      } else {
        debugLogger.log(`[Server] New WS connection but no config yet`);
      }

      // Map to store confirmation callbacks for this connection
      const confirmationCallbacks = new Map<
        string,
        (outcome: ToolConfirmationOutcome) => void
      >();

      // Helper to emit subagent events
      const emitSubagentEvent = (
        type: 'subagent_spawned' | 'subagent_activity' | 'subagent_completed',
        data: Record<string, unknown>,
      ) => {
        ws.send(JSON.stringify({ type, ...data }));
      };

      ws.on('message', async (message) => {
        try {
          const data = JSON.parse(message.toString());
          debugLogger.log(`[Server] WS message received: type=${data.type}`);

          // Handle tool confirmation
          if (data.type === 'tool_confirmation') {
            // In passive mode, forward to CLI
            if (this.isPassiveMode && this.options.onToolConfirmation) {
              let outcome = ToolConfirmationOutcome.Cancel;
              if (data.approved) {
                outcome = data.alwaysApprove
                  ? ToolConfirmationOutcome.ProceedAlways
                  : ToolConfirmationOutcome.ProceedOnce;
              }
              this.options.onToolConfirmation(data.callId, outcome);
              return;
            }

            // Standalone mode: use local callbacks
            const callback = confirmationCallbacks.get(data.callId);
            if (callback) {
              let outcome = ToolConfirmationOutcome.Cancel;
              if (data.approved) {
                outcome = data.alwaysApprove
                  ? ToolConfirmationOutcome.ProceedAlways
                  : ToolConfirmationOutcome.ProceedOnce;
              }
              callback(outcome);
              confirmationCallbacks.delete(data.callId);
            }
            return;
          }

          // Handle stop request
          if (data.type === 'stop') {
            if (this.isPassiveMode && this.options.onAbortRequest) {
              this.options.onAbortRequest();
            } else {
              sessionAbortController.abort();
            }
            return;
          }

          // Handle client input (from Web UI)
          if (data.type === 'client_input') {
            if (this.isPassiveMode && this.options.onClientInput) {
              this.options.onClientInput(data.content);
            }
            return;
          }

          // Handle message
          if (data.type === 'message') {
            // In passive mode, forward to CLI via onClientInput callback
            if (this.isPassiveMode) {
              if (this.options.onClientInput) {
                debugLogger.log(
                  `[Server] Forwarding message to CLI: ${data.content?.substring(0, 50)}...`,
                );
                this.options.onClientInput(data.content);
              } else {
                debugLogger.log(
                  `[Server] Passive mode but no onClientInput handler`,
                );
              }
              return;
            }

            // Standalone mode message processing
            await this.processStandaloneMessage(
              ws,
              data,
              sessionAbortController,
              connectionId,
              confirmationCallbacks,
              emitSubagentEvent,
            );
          }
        } catch (error: unknown) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          debugLogger.error('WebSocket message error:', error);
          ws.send(JSON.stringify({ type: 'error', error: errorMessage }));
        }
      });
    });
  }

  private async processStandaloneMessage(
    ws: WebSocket,
    data: {
      content: string;
      images?: Array<{ mimeType: string; data: string }>;
    },
    sessionAbortController: AbortController,
    connectionId: string,
    confirmationCallbacks: Map<
      string,
      (outcome: ToolConfirmationOutcome) => void
    >,
    emitSubagentEvent: (
      type: 'subagent_spawned' | 'subagent_activity' | 'subagent_completed',
      data: Record<string, unknown>,
    ) => void,
  ): Promise<void> {
    if (!this.chat || !this.config) {
      ws.send(
        JSON.stringify({ type: 'error', error: 'Agent not initialized' }),
      );
      return;
    }

    let currentMessageParts: PartUnion[] = [{ text: data.content }];

    // Process @file inclusions if content is a string
    if (typeof data.content === 'string') {
      currentMessageParts = await this.processAtFileInclusions(
        data.content,
        this.config,
      );
    }

    // Add images to message parts if provided
    if (data.images && data.images.length > 0) {
      debugLogger.log(`[Server] Processing ${data.images.length} image(s)`);
      const imageParts: PartUnion[] = data.images.map((img) => ({
        inlineData: {
          mimeType: img.mimeType,
          data: img.data,
        },
      }));
      // Prepend images before text content
      currentMessageParts = [...imageParts, ...currentMessageParts];
    }

    let loopCount = 0;
    const MAX_LOOPS = 10;
    let continueRetryAttempted = false;

    while (loopCount < MAX_LOOPS) {
      loopCount++;

      const responseParts: unknown[] = [];
      try {
        const responseStream = await this.chat.sendMessageStream(
          { model: this.config.getModel() },
          currentMessageParts,
          randomUUID(),
          sessionAbortController.signal,
        );

        for await (const event of responseStream) {
          if (event.type === 'chunk') {
            const content = event.value.candidates?.[0]?.content;
            if (content?.parts) {
              responseParts.push(...content.parts);
              const text = content.parts
                .filter((p) => p.text)
                .map((p) => p.text)
                .join('');
              if (text) {
                ws.send(JSON.stringify({ type: 'chunk', content: text }));
              }
            }

            if (event.value.usageMetadata) {
              this.sendStatusToClient(
                ws,
                event.value.usageMetadata.totalTokenCount,
              );
            }
          }
        }
      } catch (streamError: unknown) {
        const streamErrorMessage =
          streamError instanceof Error
            ? streamError.message
            : String(streamError);

        if (
          streamErrorMessage.includes(
            'Model stream ended with malformed function call',
          )
        ) {
          if (!continueRetryAttempted) {
            debugLogger.log(
              'MALFORMED_FUNCTION_CALL detected, retrying with "Please continue."',
            );
            continueRetryAttempted = true;
            currentMessageParts = [{ text: 'System: Please continue.' }];
            continue;
          }
          debugLogger.log(
            'MALFORMED_FUNCTION_CALL retry exhausted, completing with warning',
          );
          ws.send(
            JSON.stringify({
              type: 'chunk',
              content:
                '\n\n⚠️ The model attempted a tool call but it was malformed. Please try your request again.',
            }),
          );
          ws.send(JSON.stringify({ type: 'done' }));
          return;
        }
        throw streamError;
      }

      const toolCalls = responseParts
        .filter(
          (p): p is { functionCall: unknown } =>
            !!p && typeof p === 'object' && 'functionCall' in p,
        )
        .map((p) => p.functionCall);

      if (toolCalls.length > 0) {
        const toolResults = await new Promise<unknown[]>((resolve) => {
          this.activeScheduler = new CoreToolScheduler({
            config: this.config!,
            getPreferredEditor: () => undefined,
            onToolCallsUpdate: (toolCallsData: ToolCall[]) => {
              const message = {
                type: 'tool_update',
                toolCalls: toolCallsData.map((tc) => {
                  const base = {
                    status: tc.status,
                    request: {
                      callId: tc.request.callId,
                      name: tc.request.name,
                      args: tc.request.args,
                    },
                  };

                  if (
                    tc.status === 'awaiting_approval' &&
                    tc.confirmationDetails
                  ) {
                    return {
                      ...base,
                      confirmationDetails: {
                        type: (
                          tc.confirmationDetails as Record<string, unknown>
                        )?.type,
                        title: (
                          tc.confirmationDetails as Record<string, unknown>
                        )?.title,
                        command: (
                          tc.confirmationDetails as Record<string, unknown>
                        )?.command,
                        fileDiff: (
                          tc.confirmationDetails as Record<string, unknown>
                        )?.fileDiff,
                        fileName: (
                          tc.confirmationDetails as Record<string, unknown>
                        )?.fileName,
                      },
                    };
                  } else if (tc.status === 'executing') {
                    return {
                      ...base,
                      liveOutput: tc.liveOutput,
                    };
                  } else if (tc.status === 'success' || tc.status === 'error') {
                    return {
                      ...base,
                      resultDisplay: tc.response.resultDisplay,
                      error:
                        tc.status === 'error'
                          ? tc.response.error?.message
                          : undefined,
                    };
                  }

                  return base;
                }),
              };

              ws.send(JSON.stringify(message));

              // Track subagent tool calls
              toolCallsData.forEach((tc) => {
                const isSubagentTool = tc.request.name === 'delegate_to_agent';
                const subagentKey = `${connectionId}-${tc.request.callId}`;

                if (isSubagentTool) {
                  const args = tc.request.args;
                  const agentName = Object.keys(args)[0] || 'unknown-agent';
                  const agentInput = args[agentName] as
                    | Record<string, unknown>
                    | undefined;
                  const task =
                    (agentInput?.query as string) ||
                    (agentInput?.task as string) ||
                    '';

                  if (tc.status === 'scheduled' || tc.status === 'validating') {
                    if (!this.activeSubagents.has(subagentKey)) {
                      const agentId = `${tc.request.callId}-${agentName}`;
                      this.activeSubagents.set(subagentKey, {
                        agentId,
                        agentName,
                        toolCallId: tc.request.callId,
                        startTime: new Date().toISOString(),
                        status: 'running',
                      });

                      emitSubagentEvent('subagent_spawned', {
                        agentId,
                        agentName,
                        task: task.substring(0, 200),
                      });
                    }
                  } else if (
                    tc.status === 'success' ||
                    tc.status === 'error' ||
                    tc.status === 'cancelled'
                  ) {
                    const subagent = this.activeSubagents.get(subagentKey);
                    if (subagent) {
                      subagent.status =
                        tc.status === 'success' ? 'completed' : 'error';
                      emitSubagentEvent('subagent_completed', {
                        agentId: subagent.agentId,
                        status: subagent.status,
                        result:
                          tc.status === 'success' ? 'completed' : tc.status,
                      });
                      this.activeSubagents.delete(subagentKey);
                    }
                  } else if (tc.status === 'executing') {
                    const subagent = this.activeSubagents.get(subagentKey);
                    if (subagent) {
                      emitSubagentEvent('subagent_activity', {
                        agentId: subagent.agentId,
                        agentName: subagent.agentName,
                        event: {
                          type: 'TOOL_CALL_START',
                          data: { status: 'executing' },
                        },
                      });
                    }
                  }
                }

                // Capture confirmation callbacks
                if (tc.status === 'awaiting_approval') {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const details = tc.confirmationDetails as any;
                  if (details?.onConfirm) {
                    confirmationCallbacks.set(
                      tc.request.callId,
                      details.onConfirm,
                    );
                  }
                }
              });
            },
            onAllToolCallsComplete: async (completedCalls) => {
              const parts = completedCalls.flatMap(
                (c) => c.response.responseParts,
              );

              const MAX_OUTPUT_LENGTH = 100000;
              const truncatedParts = parts.map((p) => {
                if (
                  p &&
                  typeof p === 'object' &&
                  'text' in p &&
                  typeof p.text === 'string'
                ) {
                  if (p.text.length > MAX_OUTPUT_LENGTH) {
                    return {
                      text:
                        p.text.substring(0, MAX_OUTPUT_LENGTH) +
                        `\n... [Output truncated by Server (length ${p.text.length} > ${MAX_OUTPUT_LENGTH}). Use 'grep' or other tools to read specific parts.]`,
                    };
                  }
                }
                return p;
              });

              resolve(truncatedParts);
            },
          });

          const requests = toolCalls.map(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (tc: any) =>
              ({
                callId: tc.id,
                name: tc.name,
                args: tc.args || {},
                prompt_id: randomUUID(),
              }) as ToolCallRequestInfo,
          );

          // eslint-disable-next-line @typescript-eslint/no-floating-promises
          this.activeScheduler.schedule(requests, new AbortController().signal);
        });

        currentMessageParts = toolResults as PartUnion[];
      } else {
        break;
      }
    }
    ws.send(JSON.stringify({ type: 'done' }));
  }

  private async processAtFileInclusions(
    text: string,
    config: Config,
  ): Promise<PartUnion[]> {
    const regex = /@(?:(?:"([^"]+)")|([^\s"]+))/g;

    return flatMapTextParts([{ text }], async (t) => {
      if (!t.includes('@')) return [{ text: t }];

      const parts: PartUnion[] = [];
      let lastIndex = 0;
      let match;

      while ((match = regex.exec(t)) !== null) {
        const [fullMatch, quotedPath, simplePath] = match;
        const filePath = quotedPath || simplePath;
        const startIndex = match.index;

        if (startIndex > lastIndex) {
          parts.push({ text: t.substring(lastIndex, startIndex) });
        }

        try {
          let absPath: string;

          const directAbsPath = path.resolve(config.getTargetDir(), filePath);
          try {
            await fs.access(directAbsPath);
            absPath = directAbsPath;
          } catch {
            const options = {
              projectRoot: config.getProjectRoot(),
              ignoreDirs: [],
              useGitignore: config.getFileFilteringRespectGitIgnore(),
              useGeminiignore: config.getFileFilteringRespectGeminiIgnore(),
              cache: false,
              cacheTtl: 0,
              enableRecursiveFileSearch: config.getEnableRecursiveFileSearch(),
              enableFuzzySearch: config.getFileFilteringEnableFuzzySearch(),
              fileDiscoveryService: config.getFileService(),
            };
            const fileSearch = FileSearchFactory.create(options);
            await fileSearch.initialize();
            const results = await fileSearch.search(filePath, {
              maxResults: 1,
            });

            if (results.length > 0) {
              absPath = path.resolve(config.getTargetDir(), results[0]);
            } else {
              throw new Error(`File not found: "${filePath}"`);
            }
          }

          const result = await processSingleFileContent(
            absPath,
            config.getTargetDir(),
            config.getFileSystemService(),
          );

          parts.push({ text: `\n[Start of file: ${filePath}]\n` });

          if (typeof result.llmContent === 'string') {
            parts.push({ text: result.llmContent });
          } else {
            parts.push(result.llmContent);
          }

          parts.push({ text: `\n[End of file: ${filePath}]\n` });
        } catch (e) {
          const errorMessage = `Failed to read file "${filePath}": ${e instanceof Error ? e.message : String(e)}`;
          throw new Error(errorMessage);
        }

        lastIndex = startIndex + fullMatch.length;
      }

      if (lastIndex < t.length) {
        parts.push({ text: t.substring(lastIndex) });
      }

      return parts;
    });
  }

  private sendStatusToClient(ws: WebSocket, tokens?: number): void {
    if (!this.config) return;

    const status = {
      type: 'status',
      model: this.config.getModel(),
      authType: this.config.getContentGeneratorConfig()?.authType || 'Unknown',
      tokens: tokens ?? this.chat?.getLastPromptTokenCount() ?? 0,
      mcpServers: Object.keys(this.config.getMcpServers() || {}),
      contextFiles: this.config.getGeminiMdFilePaths() || [],
      cwd: this.config.getWorkingDir(),
      passiveMode: this.isPassiveMode,
    };
    ws.send(JSON.stringify(status));
  }

  private broadcastStatus(): void {
    if (!this.wss || !this.config) return;

    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        this.sendStatusToClient(client);
      }
    });
  }

  // ============================================================================
  // Public API
  // ============================================================================

  /**
   * Start the server
   * @returns The actual port the server is listening on
   */
  async start(): Promise<number> {
    return new Promise((resolve, reject) => {
      this.server = createServer(this.app);
      this.setupWebSocket();

      this.server.on('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE') {
          // Port in use, try next port
          const nextPort = (this.options.port ?? 3901) + 1;
          this.options.port = nextPort;
          this.server!.listen(nextPort, '0.0.0.0');
        } else {
          reject(err);
        }
      });

      // Listen on all interfaces (0.0.0.0) to allow connections from other machines
      this.server.listen(this.options.port, '0.0.0.0', () => {
        this.actualPort = (this.server!.address() as { port: number }).port;
        // eslint-disable-next-line no-console
        console.log(`Server running at http://localhost:${this.actualPort}`);
        resolve(this.actualPort);
      });
    });
  }

  /**
   * Stop the server gracefully
   */
  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.wss) {
        this.wss.clients.forEach((client) => {
          client.close();
        });
        this.wss.close();
      }

      if (this.server) {
        this.server.close(() => {
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * Broadcast an event to all connected WebSocket clients
   */
  broadcast(event: string, data: unknown): void {
    if (!this.wss) {
      // Use original log to avoid recursion (broadcast -> log -> broadcast)
      this.originalLog?.(`[Server] broadcast(${event}): no WSS`);
      return;
    }

    const clientCount = this.wss.clients.size;
    const message = JSON.stringify({
      type: event,
      ...(data && typeof data === 'object' ? data : { data }),
    });

    let sentCount = 0;
    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
        sentCount++;
      }
    });

    // Log broadcasts using original logger to avoid recursion
    // Skip logging for 'log' events to prevent spam
    if (event !== 'log') {
      const dataPreview = JSON.stringify(data).substring(0, 100);
      this.originalLog?.(
        `[Server] broadcast(${event}) to ${sentCount}/${clientCount} clients: ${dataPreview}...`,
      );
    }
  }

  /**
   * Get the port the server is listening on
   */
  getPort(): number {
    return this.actualPort;
  }

  /**
   * Check if server is in passive mode
   */
  isInPassiveMode(): boolean {
    return this.isPassiveMode;
  }

  /**
   * Update the chat instance (useful for passive mode)
   */
  setChatInstance(chat: GeminiChat): void {
    this.chat = chat;
  }

  /**
   * Update the config instance (useful for passive mode)
   */
  setConfigInstance(config: Config): void {
    this.config = config;
  }

  /**
   * Broadcast tool call updates to clients
   */
  broadcastToolUpdate(toolCalls: TrackedToolCallForBroadcast[]): void {
    const message = {
      toolCalls: toolCalls.map((tc) => ({
        status: tc.status,
        request: {
          callId: tc.request.callId,
          name: tc.request.name,
          args: tc.request.args,
        },
        confirmationDetails:
          tc.status === 'awaiting_approval' && tc.confirmationDetails
            ? {
                type: (tc.confirmationDetails as Record<string, unknown>)?.type,
                title: (tc.confirmationDetails as Record<string, unknown>)
                  ?.title,
                command: (tc.confirmationDetails as Record<string, unknown>)
                  ?.command,
                fileDiff: (tc.confirmationDetails as Record<string, unknown>)
                  ?.fileDiff,
                fileName: (tc.confirmationDetails as Record<string, unknown>)
                  ?.fileName,
              }
            : undefined,
      })),
    };
    this.broadcast('tool_update', message);
  }

  /**
   * Send initial sync data to a newly connected client (passive mode)
   */
  sendInitialSync(): void {
    if (!this.config || !this.chat) return;

    const history = this.chat.getHistory();
    this.broadcast('initial_sync', {
      history,
      model: this.config.getModel(),
      approvalMode: this.config.getApprovalMode(),
      projectRoot: this.config.getTargetDir(),
      sessionId: this.config.getSessionId(),
    });
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Create a new GeminiServer instance
 */
export function createGeminiServer(
  options?: GeminiServerOptions,
): GeminiServer {
  return new GeminiServer(options);
}

// ============================================================================
// Standalone Entry Point
// ============================================================================

// Auto-start server when run directly
const isMainModule = process.argv[1]?.includes('server');
if (isMainModule) {
  const server = createGeminiServer();
  server.start().catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
