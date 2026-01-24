/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { test, expect } from '@playwright/test';

test('can execute slash commands', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('textarea[placeholder*="Type a message"]');
  await expect(input).toBeVisible();

  // 1. Execute /help
  await input.fill('/help');
  await page.keyboard.press('Enter');

  // Verify system message with help appears
  await expect(page.getByText('Available Commands')).toBeVisible();
  await expect(page.getByText('/clear')).toBeVisible();
  await expect(page.getByText('/settings')).toBeVisible();

  // 2. Execute /stats
  await input.fill('/stats');
  await page.keyboard.press('Enter');
  await expect(
    page.getByText('Session Statistics', { exact: true }),
  ).toBeVisible();
});
