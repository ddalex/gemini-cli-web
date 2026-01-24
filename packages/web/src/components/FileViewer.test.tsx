/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileViewer } from './FileViewer';
import { ThemeProvider } from '../contexts/ThemeContext';

// Wrapper component with required providers
const renderWithProviders = (ui: React.ReactElement) => {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
};

describe('FileViewer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('File Listing', () => {
    it('shows loading skeleton while fetching files', async () => {
      // Mock a delayed response
      vi.mocked(global.fetch).mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve({
                ok: true,
                json: () => Promise.resolve({ files: [] }),
              } as Response);
            }, 100);
          }),
      );

      renderWithProviders(<FileViewer />);

      // Should show loading skeletons (MUI Skeleton components)
      const skeletons = document.querySelectorAll('.MuiSkeleton-root');
      expect(skeletons.length).toBeGreaterThan(0);
    });

    it('displays files after successful fetch', async () => {
      const mockFiles = [
        { name: 'src', isDirectory: true, path: 'src', type: 'directory' },
        { name: 'package.json', isDirectory: false, path: 'package.json', size: 1024, type: 'json' },
        { name: 'README.md', isDirectory: false, path: 'README.md', size: 512, type: 'md' },
      ];

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ files: mockFiles }),
      } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByText('src')).toBeInTheDocument();
        expect(screen.getByText('package.json')).toBeInTheDocument();
        expect(screen.getByText('README.md')).toBeInTheDocument();
      });
    });

    it('shows error alert when fetch fails', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Internal server error' }),
      } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByText(/Internal server error/i)).toBeInTheDocument();
      });
    });

    it('shows initialization error when agent not ready', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'Agent not initialized (no config)' }),
      } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByText(/not initialized/i)).toBeInTheDocument();
      });
    });

    it('allows retry after error', async () => {
      // First call fails
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Server error' }),
      } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });

      // Setup successful response for retry
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ files: [{ name: 'test.txt', isDirectory: false, path: 'test.txt' }] }),
      } as Response);

      // Click retry button
      const retryButton = screen.getByRole('button', { name: /retry/i });
      await userEvent.click(retryButton);

      await waitFor(() => {
        expect(screen.getByText('test.txt')).toBeInTheDocument();
      });
    });
  });

  describe('Navigation', () => {
    it('navigates into directories when clicked', async () => {
      const mockFiles = [
        { name: 'src', isDirectory: true, path: 'src', type: 'directory' },
      ];

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ files: mockFiles }),
      } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByText('src')).toBeInTheDocument();
      });

      // Mock next directory listing
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            files: [{ name: 'index.ts', isDirectory: false, path: 'src/index.ts', type: 'ts' }],
          }),
      } as Response);

      await userEvent.click(screen.getByText('src'));

      await waitFor(() => {
        expect(screen.getByText('index.ts')).toBeInTheDocument();
      });
    });

    it('updates breadcrumbs when navigating', async () => {
      const mockFiles = [
        { name: 'src', isDirectory: true, path: 'src', type: 'directory' },
      ];

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ files: mockFiles }),
      } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByText('Root')).toBeInTheDocument();
      });
    });
  });

  describe('Sorting', () => {
    it('sorts by name when clicking name header', async () => {
      const mockFiles = [
        { name: 'zebra.txt', isDirectory: false, path: 'zebra.txt', type: 'txt' },
        { name: 'alpha.txt', isDirectory: false, path: 'alpha.txt', type: 'txt' },
      ];

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ files: mockFiles }),
      } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByText('zebra.txt')).toBeInTheDocument();
      });

      // Click name header to toggle sort
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ files: [...mockFiles].reverse() }),
      } as Response);

      await userEvent.click(screen.getByText(/Name/));

      expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('sort=name'));
    });

    it('sorts by size when clicking size header', async () => {
      const mockFiles = [
        { name: 'small.txt', isDirectory: false, path: 'small.txt', size: 100, type: 'txt' },
        { name: 'large.txt', isDirectory: false, path: 'large.txt', size: 10000, type: 'txt' },
      ];

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ files: mockFiles }),
      } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByText('small.txt')).toBeInTheDocument();
      });

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ files: mockFiles }),
      } as Response);

      await userEvent.click(screen.getByText(/Size/));

      expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('sort=size'));
    });
  });

  describe('Keyboard Filtering', () => {
    it('filters files when typing characters', async () => {
      const mockFiles = [
        { name: 'package.json', isDirectory: false, path: 'package.json', type: 'json' },
        { name: 'README.md', isDirectory: false, path: 'README.md', type: 'md' },
        { name: 'index.ts', isDirectory: false, path: 'index.ts', type: 'ts' },
      ];

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ files: mockFiles }),
      } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByText('package.json')).toBeInTheDocument();
      });

      // Type 'pack' to filter
      fireEvent.keyDown(window, { key: 'p' });
      fireEvent.keyDown(window, { key: 'a' });
      fireEvent.keyDown(window, { key: 'c' });
      fireEvent.keyDown(window, { key: 'k' });

      await waitFor(() => {
        expect(screen.getByText('package.json')).toBeInTheDocument();
        expect(screen.queryByText('README.md')).not.toBeInTheDocument();
      });
    });

    it('clears filter on Escape key', async () => {
      const mockFiles = [
        { name: 'package.json', isDirectory: false, path: 'package.json', type: 'json' },
        { name: 'README.md', isDirectory: false, path: 'README.md', type: 'md' },
      ];

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ files: mockFiles }),
      } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByText('package.json')).toBeInTheDocument();
      });

      // Type to filter
      fireEvent.keyDown(window, { key: 'p' });

      await waitFor(() => {
        expect(screen.queryByText('README.md')).not.toBeInTheDocument();
      });

      // Press Escape to clear
      fireEvent.keyDown(window, { key: 'Escape' });

      await waitFor(() => {
        expect(screen.getByText('README.md')).toBeInTheDocument();
      });
    });
  });

  describe('File Content View', () => {
    it('loads and displays file content when file is clicked', async () => {
      const mockFiles = [
        { name: 'test.txt', isDirectory: false, path: 'test.txt', type: 'txt' },
      ];

      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ files: mockFiles }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ content: 'Hello, World!' }),
        } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByText('test.txt')).toBeInTheDocument();
      });

      await userEvent.click(screen.getByText('test.txt'));

      await waitFor(() => {
        expect(screen.getByText('Hello, World!')).toBeInTheDocument();
      });
    });

    it('shows back button when viewing file content', async () => {
      const mockFiles = [
        { name: 'test.txt', isDirectory: false, path: 'test.txt', type: 'txt' },
      ];

      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ files: mockFiles }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ content: 'File content' }),
        } as Response);

      renderWithProviders(<FileViewer />);

      await waitFor(() => {
        expect(screen.getByText('test.txt')).toBeInTheDocument();
      });

      await userEvent.click(screen.getByText('test.txt'));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
      });
    });
  });
});
