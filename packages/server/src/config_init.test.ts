/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import {
  Config,
  GeminiChat,
  DEFAULT_GEMINI_MODEL,
  AuthType,
} from '@google/gemini-cli-core';
import { randomUUID } from 'node:crypto';

describe('Config Initialization', () => {
  it('should fail to generate content if refreshAuth is not called', async () => {
    const config = new Config({
      sessionId: randomUUID(),
      targetDir: process.cwd(),
      model: DEFAULT_GEMINI_MODEL,
      debugMode: true,
      cwd: process.cwd(),
      geminiMdFileCount: 0,
      geminiMdFilePaths: [],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    await config.initialize();

    const chat = new GeminiChat(config);

    // Verify that contentGenerator is undefined or not working
    // Config.getContentGenerator() might return undefined or throw if not initialized
    // In the current implementation of Config, it returns `this.contentGenerator`.
    // If refreshAuth hasn't been called, it is likely undefined.

    const generator = config.getContentGenerator();
    expect(generator).toBeUndefined();

    // Attempting to use chat should fail
    try {
      // We mock the generator call or expect it to fail immediately
      const stream = await chat.sendMessageStream(
        { model: 'test' },
        [{ text: 'test' }],
        'test',
        new AbortController().signal,
      );
      await stream.next();
      // If it doesn't throw, fail the test
      throw new Error('Should have thrown');
    } catch (e: unknown) {
      // Expect TypeError because generator is undefined
      expect(e).toBeInstanceOf(TypeError);
      if (e instanceof Error) {
        expect(e.message).toContain(
          "Cannot read properties of undefined (reading 'generateContentStream')",
        );
      }
    }
  });

  it('should have content generator after refreshAuth', async () => {
    const config = new Config({
      sessionId: randomUUID(),
      targetDir: process.cwd(),
      model: DEFAULT_GEMINI_MODEL,
      debugMode: true,
      cwd: process.cwd(),
      geminiMdFileCount: 0,
      geminiMdFilePaths: [],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    await config.initialize();

    // Call refreshAuth with a dummy auth type (or USE_GEMINI)
    // This might fail if no API key is present, but it should set the contentGenerator
    try {
      await config.refreshAuth(AuthType.USE_GEMINI);
    } catch (_) {
      // Even if auth fails (e.g. no key), we check if contentGenerator was attempted to be set
      // Actually refreshAuth sets it.
    }

    const generator = config.getContentGenerator();
    // It might be defined now, even if it's not fully functional without a key
    // Ideally we should mock creating content generator, but for this integration-like test:
    expect(generator).toBeDefined();
  });
});
