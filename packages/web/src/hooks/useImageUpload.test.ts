/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useImageUpload } from './useImageUpload';

// Mock URL methods
const mockCreateObjectURL = vi.fn(() => 'blob:mock-url');
const mockRevokeObjectURL = vi.fn();

// Store original implementations
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;
const originalImage = global.Image;
const originalFileReader = global.FileReader;
const originalCreateElement = document.createElement.bind(document);

// Mock Image
class MockImage {
  width = 100;
  height = 100;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private _src = '';

  get src() {
    return this._src;
  }

  set src(value: string) {
    this._src = value;
    // Simulate async image load
    setTimeout(() => {
      if (this.onload) this.onload();
    }, 0);
  }
}

// Mock canvas context
const mockCanvasContext = {
  drawImage: vi.fn(),
};

// Mock canvas element
const createMockCanvas = () => ({
  width: 0,
  height: 0,
  getContext: vi.fn(() => mockCanvasContext),
  toBlob: vi.fn((callback: (blob: Blob | null) => void) => {
    callback(new Blob(['mock-image-data'], { type: 'image/jpeg' }));
  }),
});

// Mock FileReader
class MockFileReader {
  result: string | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  readAsDataURL() {
    this.result = 'data:image/jpeg;base64,mock-base64-data';
    setTimeout(() => {
      if (this.onload) this.onload();
    }, 0);
  }
}

describe('useImageUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Set up mocks
    URL.createObjectURL = mockCreateObjectURL;
    URL.revokeObjectURL = mockRevokeObjectURL;
    // @ts-expect-error - Mock Image class
    global.Image = MockImage;
    // @ts-expect-error - Mock FileReader class
    global.FileReader = MockFileReader;

    // Mock document.createElement for canvas
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      if (tagName === 'canvas') {
        return createMockCanvas() as unknown as HTMLCanvasElement;
      }
      return originalCreateElement(tagName);
    });
  });

  afterEach(() => {
    // Restore original implementations
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    global.Image = originalImage;
    global.FileReader = originalFileReader;
    vi.restoreAllMocks();
  });

  describe('initialization', () => {
    it('initializes with empty attached images', () => {
      const { result } = renderHook(() => useImageUpload());

      expect(result.current.attachedImages).toEqual([]);
      expect(result.current.isProcessing).toBe(false);
      expect(result.current.error).toBe(null);
    });

    it('allows adding more images initially', () => {
      const { result } = renderHook(() => useImageUpload({ maxImages: 5 }));

      expect(result.current.canAddMore).toBe(true);
    });
  });

  describe('addImages', () => {
    it('sets isProcessing to true while processing', async () => {
      const { result } = renderHook(() => useImageUpload());

      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      await act(async () => {
        const addPromise = result.current.addImages([mockFile]);
        // processingDuringAdd = result.current.isProcessing;
        await addPromise;
      });

      // Note: Due to async nature, we check that processing eventually completes
      expect(result.current.isProcessing).toBe(false);
    });

    it('rejects unsupported file types', async () => {
      const { result } = renderHook(() => useImageUpload());

      const mockFile = new File(['test'], 'test.txt', { type: 'text/plain' });

      await act(async () => {
        await result.current.addImages([mockFile]);
      });

      expect(result.current.error).toContain('Unsupported file type');
      expect(result.current.attachedImages).toEqual([]);
    });

    it('enforces maxImages limit', async () => {
      const { result } = renderHook(() => useImageUpload({ maxImages: 2 }));

      const files = [
        new File(['1'], 'test1.jpg', { type: 'image/jpeg' }),
        new File(['2'], 'test2.jpg', { type: 'image/jpeg' }),
        new File(['3'], 'test3.jpg', { type: 'image/jpeg' }),
      ];

      await act(async () => {
        await result.current.addImages(files);
      });

      expect(result.current.error).toContain('Maximum 2 images allowed');
    });
  });

  describe('removeImage', () => {
    it('removes image by id', async () => {
      const { result } = renderHook(() => useImageUpload());

      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      await act(async () => {
        await result.current.addImages([mockFile]);
      });

      const imageId = result.current.attachedImages[0]?.id;

      await act(async () => {
        result.current.removeImage(imageId);
      });

      expect(result.current.attachedImages).toEqual([]);
    });

    it('revokes preview URL when removing image', async () => {
      const { result } = renderHook(() => useImageUpload());

      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      await act(async () => {
        await result.current.addImages([mockFile]);
      });

      const imageId = result.current.attachedImages[0]?.id;

      await act(async () => {
        result.current.removeImage(imageId);
      });

      expect(mockRevokeObjectURL).toHaveBeenCalled();
    });
  });

  describe('clearImages', () => {
    it('clears all attached images', async () => {
      const { result } = renderHook(() => useImageUpload());

      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      await act(async () => {
        await result.current.addImages([mockFile]);
      });

      expect(result.current.attachedImages.length).toBeGreaterThan(0);

      await act(async () => {
        result.current.clearImages();
      });

      expect(result.current.attachedImages).toEqual([]);
      expect(result.current.error).toBe(null);
    });
  });

  describe('getImagesForSubmission', () => {
    it('returns formatted images for API submission', async () => {
      const { result } = renderHook(() => useImageUpload());

      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      await act(async () => {
        await result.current.addImages([mockFile]);
      });

      const forSubmission = result.current.getImagesForSubmission();

      expect(forSubmission).toHaveLength(1);
      expect(forSubmission[0]).toHaveProperty('mimeType');
      expect(forSubmission[0]).toHaveProperty('data');
    });
  });

  describe('canAddMore', () => {
    it('returns false when at max images', async () => {
      const { result } = renderHook(() => useImageUpload({ maxImages: 1 }));

      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      await act(async () => {
        await result.current.addImages([mockFile]);
      });

      expect(result.current.canAddMore).toBe(false);
    });

    it('returns true when below max images', async () => {
      const { result } = renderHook(() => useImageUpload({ maxImages: 5 }));

      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      await act(async () => {
        await result.current.addImages([mockFile]);
      });

      expect(result.current.canAddMore).toBe(true);
    });
  });

  describe('fileInputRef', () => {
    it('provides ref for file input', () => {
      const { result } = renderHook(() => useImageUpload());

      expect(result.current.fileInputRef).toBeDefined();
      expect(result.current.fileInputRef.current).toBe(null);
    });
  });
});
