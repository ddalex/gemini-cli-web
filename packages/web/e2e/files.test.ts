/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { test, expect } from '@playwright/test';

test('can use file autocomplete', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('textarea[placeholder*="Type a message"]');
  await expect(input).toBeVisible();

  // 1. Trigger autocomplete with @
  await input.fill('Check this file @');

  // Verify autocomplete popper appears
  const popper = page.locator('.MuiPopper-root');
  await expect(popper).toBeVisible();

  // Verify mock files are listed
  await expect(page.getByText('file1.ts')).toBeVisible();
  await expect(page.getByText('file2.ts')).toBeVisible();

  // 2. Select a file
  await page.getByText('file1.ts').click();

  // Verify autocomplete is closed
  await expect(popper).not.toBeVisible();

  // Verify input content (it should have the file name appended)
  const inputValue = await input.inputValue();
  expect(inputValue).toContain('@file1.ts');
});

test('can navigate to files view', async ({ page }) => {
  await page.goto('/');

  // Click Files in sidebar
  const filesButton = page.getByRole('button', { name: 'Files' });
  await filesButton.click();

  // Verify Files view is shown
  await expect(page.getByText('Root', { exact: true })).toBeVisible();
  await expect(page.getByText('README.md')).toBeVisible();
});
