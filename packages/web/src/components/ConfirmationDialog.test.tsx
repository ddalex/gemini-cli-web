/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmationDialog } from './ConfirmationDialog';

describe('ConfirmationDialog', () => {
  const defaultProps = {
    open: true,
    toolName: 'test_tool',
    args: { param1: 'value1' },
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
    onAlwaysApprove: vi.fn(),
  };

  describe('Basic Rendering', () => {
    it('renders dialog when open is true', () => {
      render(<ConfirmationDialog {...defaultProps} />);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('does not render dialog when open is false', () => {
      render(<ConfirmationDialog {...defaultProps} open={false} />);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('displays default title when no custom title provided', () => {
      render(<ConfirmationDialog {...defaultProps} />);
      expect(screen.getByText('Confirm Tool Execution')).toBeInTheDocument();
    });

    it('displays custom title from confirmationDetails', () => {
      render(
        <ConfirmationDialog
          {...defaultProps}
          confirmationDetails={{ title: 'Custom Title' }}
        />,
      );
      expect(screen.getByText('Custom Title')).toBeInTheDocument();
    });
  });

  describe('Shell Command Display', () => {
    it('shows shell command when type is exec', () => {
      render(
        <ConfirmationDialog
          {...defaultProps}
          confirmationDetails={{
            type: 'exec',
            command: 'ls -la',
          }}
        />,
      );

      expect(
        screen.getByText(/wants to run the following shell command/i),
      ).toBeInTheDocument();
      expect(screen.getByText('ls -la')).toBeInTheDocument();
    });

    it('shows shell command for run_shell_command tool', () => {
      render(
        <ConfirmationDialog
          {...defaultProps}
          toolName="run_shell_command"
          args={{ command: 'npm install' }}
        />,
      );

      expect(
        screen.getByText(/wants to run the following shell command/i),
      ).toBeInTheDocument();
      expect(screen.getByText('npm install')).toBeInTheDocument();
    });
  });

  describe('Generic Tool Display', () => {
    it('shows tool name and args for non-shell tools', () => {
      render(
        <ConfirmationDialog
          {...defaultProps}
          toolName="read_file"
          args={{ path: '/some/path.txt' }}
        />,
      );

      expect(
        screen.getByText(/wants to execute the following tool/i),
      ).toBeInTheDocument();
      expect(screen.getByText('read_file')).toBeInTheDocument();
      expect(screen.getByText(/\/some\/path\.txt/)).toBeInTheDocument();
    });
  });

  describe('File Edit Display', () => {
    it('shows file name for edit operations', () => {
      render(
        <ConfirmationDialog
          {...defaultProps}
          confirmationDetails={{
            type: 'edit',
            fileName: 'src/index.ts',
          }}
        />,
      );

      expect(screen.getByText(/File: src\/index\.ts/)).toBeInTheDocument();
    });

    it('shows file diff when provided', () => {
      const diff = `
-const oldCode = 'old';
+const newCode = 'new';
      `.trim();

      render(
        <ConfirmationDialog
          {...defaultProps}
          confirmationDetails={{
            type: 'edit',
            fileName: 'test.ts',
            fileDiff: diff,
          }}
        />,
      );

      expect(screen.getByText('Proposed Changes:')).toBeInTheDocument();
      expect(screen.getByText(/oldCode/)).toBeInTheDocument();
      expect(screen.getByText(/newCode/)).toBeInTheDocument();
    });
  });

  describe('Button Actions', () => {
    it('calls onConfirm when Approve button is clicked', async () => {
      const onConfirm = vi.fn();
      render(<ConfirmationDialog {...defaultProps} onConfirm={onConfirm} />);

      // Use exact text to avoid matching "Always Approve"
      const approveButtons = screen.getAllByRole('button').filter(
        (btn) => btn.textContent === 'Approve',
      );
      await userEvent.click(approveButtons[0]);
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('calls onCancel when Deny button is clicked', async () => {
      const onCancel = vi.fn();
      render(<ConfirmationDialog {...defaultProps} onCancel={onCancel} />);

      await userEvent.click(screen.getByRole('button', { name: /deny/i }));
      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it('calls onAlwaysApprove when Always Approve button is clicked', async () => {
      const onAlwaysApprove = vi.fn();
      render(
        <ConfirmationDialog
          {...defaultProps}
          onAlwaysApprove={onAlwaysApprove}
        />,
      );

      await userEvent.click(
        screen.getByRole('button', { name: /always approve/i }),
      );
      expect(onAlwaysApprove).toHaveBeenCalledTimes(1);
    });

    it('calls onCancel when dialog is closed via backdrop', async () => {
      const onCancel = vi.fn();
      render(<ConfirmationDialog {...defaultProps} onCancel={onCancel} />);

      // Press Escape to close the dialog
      await userEvent.keyboard('{Escape}');
      expect(onCancel).toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    it('has accessible dialog structure', () => {
      render(<ConfirmationDialog {...defaultProps} />);

      const dialog = screen.getByRole('dialog');
      expect(dialog).toBeInTheDocument();

      // Should have all three action buttons
      expect(screen.getByRole('button', { name: /deny/i })).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /always approve/i }),
      ).toBeInTheDocument();
      // Find the exact "Approve" button
      const approveButtons = screen.getAllByRole('button').filter(
        (btn) => btn.textContent === 'Approve',
      );
      expect(approveButtons.length).toBe(1);
    });

    it('has three action buttons', () => {
      render(<ConfirmationDialog {...defaultProps} />);

      const buttons = screen.getAllByRole('button');
      // Should have Deny, Always Approve, and Approve buttons
      expect(buttons.length).toBe(3);
    });
  });
});
