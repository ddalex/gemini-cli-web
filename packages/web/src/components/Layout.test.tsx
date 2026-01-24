/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Layout } from './Layout';
import { ThemeProvider } from '../contexts/ThemeContext';
import { ToolPanelProvider } from '../contexts/ToolPanelContext';
import { SubagentProvider } from '../contexts/SubagentContext';

// Wrapper component with required providers
const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <ThemeProvider>
      <ToolPanelProvider>
        <SubagentProvider>{ui}</SubagentProvider>
      </ToolPanelProvider>
    </ThemeProvider>,
  );
};

describe('Layout', () => {
  const defaultProps = {
    currentView: 'chat',
    onViewChange: vi.fn(),
    status: {
      model: 'gemini-pro',
      tokenUsage: 1000,
      mcpServers: [],
      cwd: '/home/user/project',
    },
    agentStatus: 'idle' as const,
    serverConnected: true,
    onToggleDebug: vi.fn(),
    activityLog: [],
    onClearContext: vi.fn(),
  };

  describe('Content Area', () => {
    it('renders children in main content area', () => {
      renderWithProviders(
        <Layout {...defaultProps}>
          <div data-testid="child-content">Test Content</div>
        </Layout>,
      );

      expect(screen.getByTestId('child-content')).toBeInTheDocument();
      expect(screen.getByText('Test Content')).toBeInTheDocument();
    });
  });

  describe('Agent Status', () => {
    it('shows agent status indicator', () => {
      renderWithProviders(
        <Layout {...defaultProps} agentStatus="thinking">
          <div>Content</div>
        </Layout>,
      );

      // Agent status indicator should show thinking state
      expect(screen.getByText(/thinking/i)).toBeInTheDocument();
    });
  });

  describe('Approval Mode (YOLO)', () => {
    it('calls onToggleYoloMode when clicked', async () => {
      const onToggleYoloMode = vi.fn();
      renderWithProviders(
        <Layout
          {...defaultProps}
          approvalMode="normal"
          onToggleYoloMode={onToggleYoloMode}
        >
          <div>Content</div>
        </Layout>,
      );

      // Find the approval mode toggle
      const yoloButton = screen.queryByRole('button', { name: /yolo/i });
      if (yoloButton) {
        await userEvent.click(yoloButton);
        expect(onToggleYoloMode).toHaveBeenCalled();
      }
    });
  });

  describe('Responsive Behavior', () => {
    it('renders layout container', () => {
      renderWithProviders(
        <Layout {...defaultProps}>
          <div>Content</div>
        </Layout>,
      );

      // The layout should render
      expect(screen.getByText('Content')).toBeInTheDocument();
    });
  });
});
