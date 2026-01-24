/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { test, expect } from '@playwright/test';

test('can list and resume sessions', async ({ page }) => {
  await page.goto('/');

  // Find and click History in the sidebar/drawer
  // On desktop it's always visible in the permanent drawer
  const historyButton = page.getByRole('button', {
    name: 'History',
    exact: true,
  });
  await historyButton.click();

  // Verify session browser modal is open
  await expect(page.getByText('Session History')).toBeVisible();

  // Verify mock session 1 is visible
  await expect(page.getByText('Test Session 1')).toBeVisible();

  // Click the session to resume it
  const sessionItem = page.getByText('Test Session 1');
  await sessionItem.click();

  // Verify session browser is closed
  await expect(page.getByText('Session History')).not.toBeVisible();

  // Verify history messages are in the chat
  await expect(page.getByText('Old message')).toBeVisible();
  await expect(page.getByText('Old response')).toBeVisible();
});
