/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { test, expect } from '@playwright/test';

test('synchronizes user messages from CLI', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByPlaceholder('Type a message...')).toBeVisible();

  // 1. Simulate a user message being typed in the CLI
    // 1. Simulate a user message being typed in the CLI
  await request.post('http://localhost:3801/api/test/broadcast', {
    data: {
      type: 'user_message',
      content: 'Message from CLI',
    },
  });

  // 2. Verify it appears in the Web UI chat
  await expect(page.getByText('Message from CLI').first()).toBeVisible();

  // 3. Verify it shows as a user message (role)
  // Our layout shows role name
  await expect(page.getByText('user', { exact: true }).first()).toBeVisible();
});

test('handles model thoughts from backend', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByPlaceholder('Type a message...')).toBeVisible();

  // 1. Simulate model thoughts
    // 1. Simulate a user message being typed in the CLI
  await request.post('http://localhost:3801/api/test/broadcast', {
    data: {
      type: 'thought',
      thought: {
        subject: 'searching',
        text: 'I am searching for your files...',
      },
    },
  });

  // 2. Verify thinking panel update
  // The headline is the subject 'searching'
  await expect(page.getByText('Thinking Process')).toBeVisible();
  await expect(page.getByText('searching').first()).toBeVisible();
  await expect(
    page.getByText('I am searching for your files...').first(),
  ).toBeVisible();
});
