/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { test, expect } from '@playwright/test';

test('can track subagent activity', async ({ page, request }) => {
  page.on('console', (msg) =>
    console.log('BROWSER LOG (subagents):', msg.text()),
  );
  await page.goto('/');
  await expect(page.getByPlaceholder('Type a message...')).toBeVisible({
    timeout: 30000,
  });

  // 1. Spawn a subagent
  await request.post('http://localhost:3801/api/test/broadcast', {
    data: {
      type: 'subagent_spawned',
      agentId: 'agent-123',
      agentName: 'SearchAgent',
      task: 'Find information about subagents',
    },
  });

  // Small wait for WS to process
  await page.waitForTimeout(500);

  // Verify tab appears in SubagentTabs
  const agentTab = page.getByRole('tab').filter({ hasText: 'SearchAgent' });
  await expect(agentTab).toBeVisible();

  // 2. Add activity
  await request.post('http://localhost:3801/api/test/broadcast', {
    data: {
      type: 'subagent_activity',
      agentId: 'agent-123',
      agentName: 'SearchAgent',
      event: {
        type: 'THOUGHT_CHUNK',
        data: { text: 'I am thinking about things...' },
      },
    },
  });

  // Small wait for activity WS
  await page.waitForTimeout(500);

  // 3. Switch to subagent tab
  await agentTab.click();

  // Small wait for render
  await page.waitForTimeout(500);

  // Verify ToolDetailView is shown (as subagents are now tool calls in the main window)
  await expect(page.getByText('SearchAgent').first()).toBeVisible();
  await expect(page.getByText('Input Parameters')).toBeVisible();
  await expect(
    page.getByText('Find information about subagents').first(),
  ).toBeVisible();
  await expect(
    page.getByText('I am thinking about things...').first(),
  ).toBeVisible();

  // 4. Complete subagent
  await request.post('http://localhost:3801/api/test/broadcast', {
    data: {
      type: 'subagent_completed',
      agentId: 'agent-123',
      status: 'completed',
      result: 'Found everything!',
    },
  });

  // Verify status update in view
  await expect(page.getByText('completed').first()).toBeVisible();
  await expect(page.getByText('Execution Result')).toBeVisible();
  await expect(page.getByText('Found everything!')).toBeVisible();

  // 5. Go back to main chat
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByPlaceholder('Type a message...')).toBeVisible();
});
