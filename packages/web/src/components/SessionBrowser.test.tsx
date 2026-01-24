/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SessionBrowser } from './SessionBrowser';

describe('SessionBrowser', () => {
  const defaultProps = {
    open: true,
    onClose: vi.fn(),
    onSessionResume: vi.fn(),
  };

  const mockSessions = [
    {
      id: 'session-1',
      displayName: 'First session about TypeScript',
      firstUserMessage: 'Help me with TypeScript',
      messageCount: 10,
      startTime: '2024-01-15T10:00:00Z',
      lastUpdated: '2024-01-15T10:30:00Z',
      relativeTime: '2 hours ago',
      isCurrentSession: false,
      index: 1,
    },
    {
      id: 'session-2',
      displayName: 'Current coding session',
      firstUserMessage: 'What is the best approach',
      messageCount: 5,
      startTime: '2024-01-15T12:00:00Z',
      lastUpdated: '2024-01-15T12:30:00Z',
      relativeTime: 'Just now',
      isCurrentSession: true,
      index: 2,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    // Mock window.confirm
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  describe('Loading State', () => {
    it('shows loading spinner while fetching sessions', async () => {
      vi.mocked(global.fetch).mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve({
                ok: true,
                json: () => Promise.resolve({ sessions: [] }),
              } as Response);
            }, 100);
          }),
      );

      render(<SessionBrowser {...defaultProps} />);

      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('hides loading spinner after sessions load', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: mockSessions }),
      } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });
    });
  });

  describe('Session Display', () => {
    it('displays session list after loading', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: mockSessions }),
      } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByText('First session about TypeScript')).toBeInTheDocument();
        expect(screen.getByText('Current coding session')).toBeInTheDocument();
      });
    });

    it('shows message count for each session', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: mockSessions }),
      } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByText('10 messages')).toBeInTheDocument();
        expect(screen.getByText('5 messages')).toBeInTheDocument();
      });
    });

    it('shows relative time for each session', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: mockSessions }),
      } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByText('2 hours ago')).toBeInTheDocument();
        expect(screen.getByText('Just now')).toBeInTheDocument();
      });
    });

    it('shows Current chip for current session', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: mockSessions }),
      } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByText('Current')).toBeInTheDocument();
      });
    });

    it('shows empty state when no sessions', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: [] }),
      } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByText(/No saved sessions found/i)).toBeInTheDocument();
      });
    });
  });

  describe('Session Resume', () => {
    it('resumes session when clicked', async () => {
      const onSessionResume = vi.fn();
      const mockMessages = [
        { type: 'user', content: 'Hello' },
        { type: 'gemini', content: 'Hi there!' },
      ];

      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ sessions: mockSessions }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ messages: mockMessages }),
        } as Response);

      render(
        <SessionBrowser
          {...defaultProps}
          onSessionResume={onSessionResume}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText('First session about TypeScript')).toBeInTheDocument();
      });

      await userEvent.click(screen.getByText('First session about TypeScript'));

      await waitFor(() => {
        expect(onSessionResume).toHaveBeenCalledWith([
          { role: 'user', content: 'Hello' },
          { role: 'model', content: 'Hi there!' },
        ]);
      });
    });

    it('prevents resuming current session', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: mockSessions }),
      } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByText('Current coding session')).toBeInTheDocument();
      });

      // The current session button should be disabled
      const currentSessionButton = screen.getByText('Current coding session').closest('div[role="button"]');
      expect(currentSessionButton).toHaveClass('Mui-disabled');
    });

    it('handles session resume click', async () => {
      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ sessions: mockSessions }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ messages: [] }),
        } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByText('First session about TypeScript')).toBeInTheDocument();
      });

      await userEvent.click(screen.getByText('First session about TypeScript'));

      // Verify the resume API was called
      await waitFor(() => {
        expect(fetch).toHaveBeenCalledWith('/api/sessions/session-1/resume', {
          method: 'POST',
        });
      });
    });
  });

  describe('Session Delete', () => {
    it('renders delete icons for sessions', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: mockSessions }),
      } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByText('First session about TypeScript')).toBeInTheDocument();
      });

      // Find delete icons - should be present for each session
      const deleteIcons = screen.getAllByTestId('DeleteIcon');
      expect(deleteIcons.length).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('shows error alert when fetch fails', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        statusText: 'Internal Server Error',
      } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByText(/Failed to fetch sessions/i)).toBeInTheDocument();
      });
    });

    it('shows error when resume fails', async () => {
      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ sessions: mockSessions }),
        } as Response)
        .mockResolvedValueOnce({
          ok: false,
          statusText: 'Not Found',
        } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByText('First session about TypeScript')).toBeInTheDocument();
      });

      await userEvent.click(screen.getByText('First session about TypeScript'));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByText(/Failed to resume session/i)).toBeInTheDocument();
      });
    });
  });

  describe('Refresh', () => {
    it('has a refresh button', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: mockSessions }),
      } as Response);

      render(<SessionBrowser {...defaultProps} />);

      await waitFor(() => {
        expect(screen.getByText('First session about TypeScript')).toBeInTheDocument();
      });

      // Refresh icon should be present
      expect(screen.getByTestId('RefreshIcon')).toBeInTheDocument();
    });
  });

  describe('Close', () => {
    it('calls onClose when close button clicked', async () => {
      const onClose = vi.fn();
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: [] }),
      } as Response);

      render(<SessionBrowser {...defaultProps} onClose={onClose} />);

      // Wait for dialog to be rendered
      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      });

      // Find and click close button
      const closeButton = screen.getByRole('button', { name: /close/i });
      await userEvent.click(closeButton);
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('Dialog Visibility', () => {
    it('does not render when open is false', () => {
      render(<SessionBrowser {...defaultProps} open={false} />);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('renders dialog when open is true', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sessions: [] }),
      } as Response);

      render(<SessionBrowser {...defaultProps} open={true} />);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });
});
