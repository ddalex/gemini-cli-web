/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import { createServer, type Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { AddressInfo } from 'node:net';

export class MockGeminiServer {
  private app: express.Application;
  private server: HttpServer | null = null;
  private wss: WebSocketServer | null = null;
  public port: number = 0;

  constructor() {
    this.app = express();
    this.app.use(express.json());
    this.setupRoutes();
  }

  private setupRoutes() {
    this.app.post('/api/agent/init', (req, res) => {
      res.json({
        status: 'initialized',
        sessionId: 'mock-session',
        projectRoot: '/mock/root',
      });
    });

    this.app.get('/api/activity/log', (req, res) => {
      res.json({ log: [] });
    });

    this.app.get('/api/approval-mode', (req, res) => {
      res.json({ mode: 'default', modes: ['default', 'yolo'] });
    });

    this.app.get('/api/models', (req, res) => {
      res.json({
        currentModel: 'gemini-2.0-flash-exp',
        models: [
          {
            id: 'gemini-2.0-flash-exp',
            name: 'Gemini 2.0 Flash',
            category: 'preview',
          },
        ],
      });
    });

    this.app.get('/api/sessions', (req, res) => {
      res.json({
        sessions: [
          {
            id: 'session-1',
            displayName: 'Test Session 1',
            firstUserMessage: 'Hello Session 1',
            messageCount: 2,
            startTime: new Date().toISOString(),
            lastUpdated: new Date().toISOString(),
            relativeTime: '1 hour ago',
            isCurrentSession: false,
            index: 1,
          },
        ],
      });
    });

    this.app.post('/api/sessions/:sessionId/resume', (req, res) => {
      res.json({
        status: 'resumed',
        session: { id: req.params.sessionId, displayName: 'Resumed Session' },
        messages: [
          {
            id: '1',
            type: 'user',
            content: 'Old message',
            timestamp: new Date().toISOString(),
          },
          {
            id: '2',
            type: 'gemini',
            content: 'Old response',
            timestamp: new Date().toISOString(),
          },
        ],
      });
    });

    this.app.delete('/api/sessions/:sessionId', (req, res) => {
      res.json({
        status: 'deleted',
        session: { id: req.params.sessionId, displayName: 'Deleted' },
      });
    });

    this.app.get('/api/files/list', (req, res) => {
      res.json({
        files: [
          { name: 'src', isDirectory: true, path: 'src', type: 'directory' },
          {
            name: 'README.md',
            isDirectory: false,
            path: 'README.md',
            size: 1024,
            type: 'md',
          },
        ],
      });
    });

    this.app.get('/api/files/search', (req, res) => {
      res.json({ files: ['file1.ts', 'file2.ts'] });
    });

    this.app.post('/api/test/broadcast', (req, res) => {
      console.log('Broadcasting test event:', JSON.stringify(req.body));
      const message = JSON.stringify(req.body);
      this.wss?.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      });
      res.json({ status: 'broadcasted' });
    });
  }

  async start(port: number = 0): Promise<number> {
    return new Promise((resolve) => {
      this.server = createServer(this.app);
      this.wss = new WebSocketServer({ server: this.server });

      this.wss.on('connection', (ws) => {
        ws.on('message', (message) => {
          const data = JSON.parse(message.toString());
          if (data.type === 'message') {
            // Echo back with a mock response
            ws.send(
              JSON.stringify({
                type: 'chunk',
                content: 'This is a mock response to: ' + data.content,
              }),
            );
            ws.send(JSON.stringify({ type: 'done' }));
          } else if (data.type === 'tool_confirmation') {
            // Broadcast the confirmation result for testing
            this.wss?.clients.forEach((client) => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(
                  JSON.stringify({
                    type: 'test_confirmation_received',
                    callId: data.callId,
                    approved: data.approved,
                  }),
                );
              }
            });
          }
        });

        // Send initial sync
        ws.send(
          JSON.stringify({
            type: 'initial_sync',
            history: [],
            model: 'gemini-2.0-flash-exp',
            approvalMode: 'default',
            projectRoot: '/mock/root',
            sessionId: 'mock-session',
          }),
        );

        // Send status
        ws.send(
          JSON.stringify({
            type: 'status',
            model: 'gemini-2.0-flash-exp',
            tokens: 0,
            mcpServers: [],
            cwd: '/mock/root',
          }),
        );
      });

      this.server.listen(port, '127.0.0.1', () => {
        this.port = (this.server.address() as AddressInfo).port;
        resolve(this.port);
      });
    });
  }

  async stop() {
    return new Promise<void>((resolve) => {
      this.wss?.close();
      this.server.close(() => resolve());
    });
  }
}
