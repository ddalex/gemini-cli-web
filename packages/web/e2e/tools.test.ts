/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { test, expect } from '@playwright/test';

test('can approve tool calls', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByPlaceholder('Type a message...')).toBeVisible({
    timeout: 30000,
  });

  // 1. Trigger a tool call requiring approval
  await request.post('http://localhost:3801/api/test/broadcast', {
    data: {
      type: 'tool_update',
      toolCalls: [
        {
          status: 'awaiting_approval',
          request: {
            callId: 'tool-1',
            name: 'read_file',
            args: { path: 'secret.txt' },
          },
          confirmationDetails: {
            title: 'Read secret.txt',
            type: 'file_read',
          },
        },
      ],
    },
  });

  // 2. Verify confirmation dialog appears
  await expect(
    page.getByRole('heading', { name: 'Read secret.txt' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'read_file' })).toBeVisible();

  // 3. Approve the tool call
  const approveButton = page.getByRole('button', {
    name: 'Approve',
    exact: true,
  });
  await approveButton.click();

  // 4. Verify dialog closes
  await expect(
    page.getByRole('heading', { name: 'Read secret.txt' }),
  ).not.toBeVisible();
});
