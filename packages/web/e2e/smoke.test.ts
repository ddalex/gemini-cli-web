/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { test, expect } from '@playwright/test';

test('has title', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Gemini/);
});

test('renders chat input', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('textarea[placeholder*="Type a message"]');
  await expect(input).toBeVisible();
});

test('can send a message and receive response', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('textarea[placeholder*="Type a message"]');
  await input.fill('Hello Mock');
  await page.keyboard.press('Enter');

  // Check if user message appears
  await expect(page.getByText('Hello Mock', { exact: true })).toBeVisible();

  // Check if mock response appears
  await expect(
    page.getByText('This is a mock response to: Hello Mock'),
  ).toBeVisible();
});
