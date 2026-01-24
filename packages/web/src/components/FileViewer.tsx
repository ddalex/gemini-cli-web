/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  TextField,
  Button,
  Breadcrumbs,
  Link,
  Chip,
  CircularProgress,
  Alert,
  Skeleton,
} from '@mui/material';
import {
  Folder as FolderIcon,
  InsertDriveFile as InsertDriveFileIcon,
  ArrowBack as ArrowBackIcon,
  Home as HomeIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import {
  vscDarkPlus,
  vs,
  // eslint-disable-next-line import/no-internal-modules
} from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useTheme } from '../contexts/ThemeContext';

interface FileEntry {
  name: string;
  isDirectory: boolean;
  path: string;
  size?: number;
  mtime?: string;
  type?: string;
}

interface FileViewerProps {
  initialFile?: string | null;
  onCloseFile?: () => void;
}

export function FileViewer({ initialFile, onCloseFile }: FileViewerProps) {
  const [currentPath, setCurrentPath] = useState('');
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fileLoadError, setFileLoadError] = useState<string | null>(null);
  const { currentTheme } = useTheme();

  useEffect(() => {
    if (initialFile) {
      loadFileContent(initialFile);
    }
  }, [initialFile]);

  useEffect(() => {
    if (!selectedFile) {
      // Reset sort to default when loading new path
      setSortBy('name');
      setSortOrder('asc');
      fetchFiles(currentPath, 'name', 'asc');
    }
  }, [currentPath, selectedFile]);

  // Clear search when path changes
  useEffect(() => {
    setSearchQuery('');
  }, [currentPath]);

  const fetchFiles = useCallback(async (path: string, sort: string, order: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/files/list?path=${encodeURIComponent(path)}&sort=${sort}&order=${order}`,
      );

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        if (res.status === 400 && errorData.error?.includes('not initialized')) {
          throw new Error('Agent not initialized. Please wait for the server to be ready.');
        }
        throw new Error(errorData.error || `Server error: ${res.status}`);
      }

      const data = await res.json();
      if (data.files) {
        setFiles(data.files);
      } else {
        setFiles([]);
      }
      setSelectedFile(null);
      setError(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load files';
      setError(errorMessage);
      setFiles([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleSort = (field: string) => {
    const newOrder = sortBy === field && sortOrder === 'asc' ? 'desc' : 'asc';
    setSortBy(field);
    setSortOrder(newOrder);
    fetchFiles(currentPath, field, newOrder);
  };

  // Keyboard filtering
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (selectedFile || isEditing) return;

      // If user is typing in a focused input (like search bar if we add one), ignore global listener
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        // unless it's our hidden search input? No, let's just check tag
        return;
      }

      if (e.key.length === 1 && /[a-zA-Z0-9._-]/.test(e.key)) {
        setSearchQuery((prev) => prev + e.key);
      } else if (e.key === 'Backspace') {
        setSearchQuery((prev) => prev.slice(0, -1));
      } else if (e.key === 'Escape') {
        setSearchQuery('');
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [selectedFile, isEditing]);

  const filteredFiles = files.filter((f) => {
    const queryLower = searchQuery.toLowerCase();
    const fileLower = f.name.toLowerCase();

    // If query is explicitly '.', show everything starting with '.'
    // If query starts with '.', match strictly
    // Otherwise, exclude files starting with '.' unless they match the query
    if (searchQuery === '.') return f.name.startsWith('.');

    if (!f.name.startsWith('.')) {
      return fileLower.includes(queryLower);
    }

    // It is a dotfile
    return queryLower.startsWith('.') && fileLower.includes(queryLower);
  });

  const loadFileContent = useCallback(async (path: string) => {
    setIsLoading(true);
    setFileLoadError(null);

    try {
      const res = await fetch(`/api/files/content?path=${encodeURIComponent(path)}`);

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to load file: ${res.status}`);
      }

      const data = await res.json();
      setFileContent(data.content || '');
      setSelectedFile(path);
      setIsEditing(false);
      setFileLoadError(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load file';
      setFileLoadError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const saveFileContent = useCallback(async () => {
    if (!selectedFile) return;
    setIsSaving(true);
    setSaveError(null);

    try {
      const res = await fetch('/api/files/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: selectedFile, content: fileContent }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to save file: ${res.status}`);
      }

      setIsEditing(false);
      setSaveError(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to save file';
      setSaveError(errorMessage);
    } finally {
      setIsSaving(false);
    }
  }, [selectedFile, fileContent]);

  const handleNavigate = (entry: FileEntry) => {
    if (entry.isDirectory) {
      setCurrentPath(entry.path);
    } else {
      loadFileContent(entry.path);
    }
  };

  const handleBreadcrumbClick = (pathSegmentIndex: number) => {
    if (pathSegmentIndex === -1) {
      setCurrentPath('');
      return;
    }
    const parts = currentPath.split('/');
    const newPath = parts.slice(0, pathSegmentIndex + 1).join('/');
    setCurrentPath(newPath);
  };

  const renderBreadcrumbs = () => {
    const pathParts = currentPath ? currentPath.split('/') : [];
    return (
      <Breadcrumbs aria-label="breadcrumb" sx={{ ml: 1 }}>
        <Link
          underline="hover"
          color="inherit"
          sx={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}
          onClick={() => handleBreadcrumbClick(-1)}
        >
          <HomeIcon sx={{ mr: 0.5 }} fontSize="inherit" />
          Root
        </Link>
        {pathParts.map((part, index) => {
          const isLast = index === pathParts.length - 1;
          return isLast ? (
            <Typography key={part} color="text.primary">
              {part}
            </Typography>
          ) : (
            <Link
              key={part}
              underline="hover"
              color="inherit"
              sx={{ cursor: 'pointer' }}
              onClick={() => handleBreadcrumbClick(index)}
            >
              {part}
            </Link>
          );
        })}
      </Breadcrumbs>
    );
  };

  const handleCloseFile = () => {
    setSelectedFile(null);
    if (onCloseFile) {
      onCloseFile();
    }
  };

  if (selectedFile) {
    const extension = selectedFile.split('.').pop() || 'text';
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            mb: 2,
            p: 2,
            pb: 0,
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <Button startIcon={<ArrowBackIcon />} onClick={handleCloseFile}>
            Back
          </Button>
          <Typography sx={{ ml: 2, fontWeight: 'bold' }}>
            {selectedFile}
          </Typography>
          <Box sx={{ flexGrow: 1 }} />
          {isEditing ? (
            <>
              <Button
                variant="contained"
                onClick={saveFileContent}
                disabled={isSaving}
                startIcon={isSaving ? <CircularProgress size={16} /> : undefined}
              >
                {isSaving ? 'Saving...' : 'Save'}
              </Button>
              <Button onClick={() => setIsEditing(false)} sx={{ ml: 1 }} disabled={isSaving}>
                Cancel
              </Button>
            </>
          ) : (
            <Button variant="outlined" onClick={() => setIsEditing(true)}>
              Edit
            </Button>
          )}
        </Box>
        {saveError && (
          <Alert severity="error" sx={{ mx: 2, mb: 1 }} onClose={() => setSaveError(null)}>
            {saveError}
          </Alert>
        )}
        {fileLoadError && (
          <Alert severity="error" sx={{ mx: 2, mb: 1 }} onClose={() => setFileLoadError(null)}>
            {fileLoadError}
          </Alert>
        )}
        <Box
          sx={{
            flexGrow: 1,
            overflow: 'auto',
            p: 0,
            bgcolor: currentTheme === 'dark' ? '#1e1e1e' : '#f5f5f5',
            display: 'flex',
          }}
        >
          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%', height: '100%' }}>
              <CircularProgress />
            </Box>
          ) : isEditing ? (
            <>
              <Box
                sx={{
                  p: 2,
                  pr: 1,
                  borderRight: '1px solid #333',
                  color: '#858585',
                  fontFamily: '"Fira Code", "Roboto Mono", monospace',
                  fontSize: '0.875rem',
                  lineHeight: 1.5,
                  textAlign: 'right',
                  userSelect: 'none',
                  minWidth: '3em',
                }}
              >
                {fileContent.split('\n').map((_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </Box>
              <TextField
                multiline
                fullWidth
                value={fileContent}
                onChange={(e) => setFileContent(e.target.value)}
                variant="standard"
                InputProps={{
                  disableUnderline: true,
                  spellCheck: false,
                  sx: {
                    p: 2,
                    pl: 1,
                    fontFamily: '"Fira Code", "Roboto Mono", monospace',
                    fontSize: '0.875rem',
                    lineHeight: 1.5,
                    color: '#d4d4d4',
                    height: '100%',
                    alignItems: 'flex-start',
                  },
                }}
                sx={{
                  height: '100%',
                  '& .MuiInputBase-root': {
                    height: '100%',
                  },
                }}
              />
            </>
          ) : (
            <SyntaxHighlighter
              language={extension}
              style={currentTheme === 'dark' ? vscDarkPlus : vs}
              customStyle={{
                margin: 0,
                height: '100%',
                fontSize: '0.875rem',
                lineHeight: 1.5,
              }}
              showLineNumbers={true}
              lineNumberStyle={{
                minWidth: '3em',
                paddingRight: '1em',
                color: '#858585',
                textAlign: 'right',
              }}
            >
              {fileContent}
            </SyntaxHighlighter>
          )}
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          p: 2,
          borderBottom: 1,
          borderColor: 'divider',
          flexShrink: 0,
          justifyContent: 'space-between',
        }}
      >
        {renderBreadcrumbs()}
        {searchQuery && (
          <Chip
            label={`Filter: ${searchQuery}`}
            onDelete={() => setSearchQuery('')}
            color="primary"
            size="small"
          />
        )}
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr 100px 100px 150px',
          px: 2,
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          typography: 'caption',
          fontWeight: 'bold',
        }}
      >
        <Box onClick={() => handleSort('name')} sx={{ cursor: 'pointer' }}>
          Name {sortBy === 'name' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
        </Box>
        <Box onClick={() => handleSort('type')} sx={{ cursor: 'pointer' }}>
          Type {sortBy === 'type' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
        </Box>
        <Box
          onClick={() => handleSort('size')}
          sx={{ cursor: 'pointer', textAlign: 'right' }}
        >
          Size {sortBy === 'size' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
        </Box>
        <Box
          onClick={() => handleSort('date')}
          sx={{ cursor: 'pointer', textAlign: 'right' }}
        >
          Modified {sortBy === 'date' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
        </Box>
      </Box>

      <Box sx={{ flexGrow: 1, overflowY: 'auto' }}>
        {error && (
          <Alert
            severity="error"
            sx={{ m: 2 }}
            action={
              <Button
                color="inherit"
                size="small"
                startIcon={<RefreshIcon />}
                onClick={() => fetchFiles(currentPath, sortBy, sortOrder)}
              >
                Retry
              </Button>
            }
          >
            {error}
          </Alert>
        )}
        {isLoading && !error ? (
          <Box sx={{ p: 2 }}>
            {[...Array(8)].map((_, i) => (
              <Box
                key={i}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 100px 100px 150px',
                  gap: 1,
                  py: 1,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Skeleton variant="circular" width={24} height={24} />
                  <Skeleton variant="text" width="60%" />
                </Box>
                <Skeleton variant="text" width="50%" />
                <Skeleton variant="text" width="40%" />
                <Skeleton variant="text" width="70%" />
              </Box>
            ))}
          </Box>
        ) : !error ? (
          <List>
            {filteredFiles.map((file) => (
              <ListItem disablePadding key={file.name}>
                <ListItemButton
                  onClick={() => handleNavigate(file)}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 100px 100px 150px',
                    gap: 0,
                  }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      {file.isDirectory ? (
                        <FolderIcon color="primary" />
                      ) : (
                        <InsertDriveFileIcon />
                      )}
                    </ListItemIcon>
                    <ListItemText
                      primary={file.name}
                      sx={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    />
                  </Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ alignSelf: 'center' }}
                  >
                    {file.type}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ alignSelf: 'center', textAlign: 'right' }}
                  >
                    {file.size !== undefined
                      ? file.size < 1024
                        ? `${file.size} B`
                        : `${(file.size / 1024).toFixed(1)} KB`
                      : '-'}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ alignSelf: 'center', textAlign: 'right' }}
                  >
                    {file.mtime ? new Date(file.mtime).toLocaleString() : '-'}
                  </Typography>
                </ListItemButton>
              </ListItem>
            ))}
            {filteredFiles.length === 0 && !isLoading && (
              <Box sx={{ p: 3, textAlign: 'center', color: 'text.secondary' }}>
                {searchQuery ? `No files found matching "${searchQuery}"` : 'No files in this directory'}
              </Box>
            )}
          </List>
        ) : null}
      </Box>
    </Box>
  );
}
