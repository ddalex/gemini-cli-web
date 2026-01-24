/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback, useRef } from 'react';

export interface AttachedImage {
  id: string;
  file: File;
  previewUrl: string;
  base64: string;
  mimeType: string;
}

interface UseImageUploadOptions {
  maxImages?: number;
  maxWidth?: number;
  maxHeight?: number;
  allowedTypes?: string[];
}

const DEFAULT_OPTIONS: Required<UseImageUploadOptions> = {
  maxImages: 5,
  maxWidth: 1920,
  maxHeight: 1920,
  allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
};

/**
 * Hook for handling image uploads with preview, resize, and base64 conversion.
 */
export function useImageUpload(options: UseImageUploadOptions = {}) {
  const { maxImages, maxWidth, maxHeight, allowedTypes } = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  /**
   * Generate unique ID for an image
   */
  const generateId = () => `img-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

  /**
   * Resize image using Canvas API
   */
  const resizeImage = useCallback(
    async (file: File): Promise<{ blob: Blob; width: number; height: number }> => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);

        img.onload = () => {
          URL.revokeObjectURL(url);

          let { width, height } = img;

          // Calculate new dimensions while maintaining aspect ratio
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.floor(width * ratio);
            height = Math.floor(height * ratio);
          }

          // Create canvas and draw resized image
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Failed to get canvas context'));
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);

          // Convert to blob
          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve({ blob, width, height });
              } else {
                reject(new Error('Failed to convert canvas to blob'));
              }
            },
            file.type,
            0.9,
          );
        };

        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('Failed to load image'));
        };

        img.src = url;
      });
    },
    [maxWidth, maxHeight],
  );

  /**
   * Convert blob to base64 string
   */
  const blobToBase64 = useCallback((blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Remove the data URL prefix (e.g., "data:image/png;base64,")
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(blob);
    });
  }, []);

  /**
   * Process a single file and add it to attached images
   */
  const processFile = useCallback(
    async (file: File): Promise<AttachedImage | null> => {
      // Validate file type
      if (!allowedTypes.includes(file.type)) {
        setError(`Unsupported file type: ${file.type}`);
        return null;
      }

      try {
        // Resize if needed
        const { blob } = await resizeImage(file);

        // Convert to base64
        const base64 = await blobToBase64(blob);

        // Create preview URL
        const previewUrl = URL.createObjectURL(blob);

        return {
          id: generateId(),
          file,
          previewUrl,
          base64,
          mimeType: file.type,
        };
      } catch (err) {
        setError(`Failed to process image: ${err instanceof Error ? err.message : String(err)}`);
        return null;
      }
    },
    [allowedTypes, resizeImage, blobToBase64],
  );

  /**
   * Add images from file input or drop
   */
  const addImages = useCallback(
    async (files: FileList | File[]) => {
      setError(null);
      setIsProcessing(true);

      try {
        const filesToProcess = Array.from(files);
        const remainingSlots = maxImages - attachedImages.length;

        if (filesToProcess.length > remainingSlots) {
          setError(`Maximum ${maxImages} images allowed. ${remainingSlots} slot(s) remaining.`);
          filesToProcess.splice(remainingSlots);
        }

        const processedImages = await Promise.all(
          filesToProcess.map((file) => processFile(file)),
        );

        const validImages = processedImages.filter(
          (img): img is AttachedImage => img !== null,
        );

        setAttachedImages((prev) => [...prev, ...validImages]);
      } finally {
        setIsProcessing(false);
      }
    },
    [maxImages, attachedImages.length, processFile],
  );

  /**
   * Remove an image by ID
   */
  const removeImage = useCallback((id: string) => {
    setAttachedImages((prev) => {
      const image = prev.find((img) => img.id === id);
      if (image) {
        // Revoke the preview URL to free memory
        URL.revokeObjectURL(image.previewUrl);
      }
      return prev.filter((img) => img.id !== id);
    });
  }, []);

  /**
   * Clear all attached images
   */
  const clearImages = useCallback(() => {
    attachedImages.forEach((img) => {
      URL.revokeObjectURL(img.previewUrl);
    });
    setAttachedImages([]);
    setError(null);
  }, [attachedImages]);

  /**
   * Handle paste event for clipboard images
   */
  const handlePaste = useCallback(
    async (event: ClipboardEvent | React.ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];

      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            imageFiles.push(file);
          }
        }
      }

      if (imageFiles.length > 0) {
        event.preventDefault();
        await addImages(imageFiles);
      }
    },
    [addImages],
  );

  /**
   * Open file picker
   */
  const openFilePicker = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, []);

  /**
   * Handle file input change
   */
  const handleFileInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (files && files.length > 0) {
        void addImages(files);
      }
      // Reset input value to allow selecting the same file again
      if (event.target) {
        event.target.value = '';
      }
    },
    [addImages],
  );

  /**
   * Get images formatted for API submission
   */
  const getImagesForSubmission = useCallback(() => {
    return attachedImages.map((img) => ({
      mimeType: img.mimeType,
      data: img.base64,
    }));
  }, [attachedImages]);

  return {
    attachedImages,
    isProcessing,
    error,
    fileInputRef,
    addImages,
    removeImage,
    clearImages,
    handlePaste,
    openFilePicker,
    handleFileInputChange,
    getImagesForSubmission,
    canAddMore: attachedImages.length < maxImages,
  };
}
