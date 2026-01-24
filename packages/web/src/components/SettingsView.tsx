/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Paper,
} from '@mui/material';
import { useTheme } from '../contexts/ThemeContext';

export function SettingsView() {
  const [model, setModel] = useState('');
  const [authType, setAuthType] = useState('gemini-api-key');
  const [cwd, setCwd] = useState('');
  const { currentTheme, setTheme, availableThemes } = useTheme();

  const handleSave = () => {
    // For now, we just re-initialize the agent
    fetch('/api/agent/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cwd: cwd || undefined, // Empty string means default
        model: model || undefined,
        authType,
      }),
    })
      .then(() => {
        // Ideally show a snackbar
      })
      .catch(() => {
        // Handle error silently or with UI
      });
  };

  return (
    <Box maxWidth="md" sx={{ mx: 'auto', mt: 4 }}>
      <Typography variant="h4" gutterBottom>
        Settings
      </Typography>
      <Paper sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <FormControl fullWidth>
            <InputLabel id="theme-label">Theme</InputLabel>
            <Select
              labelId="theme-label"
              value={currentTheme}
              label="Theme"
              onChange={(e) => setTheme(e.target.value)}
            >
              {availableThemes.map((theme) => (
                <MenuItem key={theme} value={theme}>
                  {theme}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth>
            <InputLabel id="auth-type-label">Authentication Type</InputLabel>
            <Select
              labelId="auth-type-label"
              value={authType}
              label="Authentication Type"
              onChange={(e) => setAuthType(e.target.value)}
            >
              <MenuItem value="gemini-api-key">Gemini API Key</MenuItem>
              <MenuItem value="vertex-ai">Vertex AI</MenuItem>
              <MenuItem value="oauth-personal">Google OAuth</MenuItem>
              <MenuItem value="compute-default-credentials">
                Compute ADC
              </MenuItem>
            </Select>
          </FormControl>

          <TextField
            label="Model"
            variant="outlined"
            placeholder="gemini-2.0-flash-exp"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            helperText="Leave empty for default"
          />

          <TextField
            label="Working Directory"
            variant="outlined"
            placeholder="/path/to/project"
            value={cwd}
            onChange={(e) => setCwd(e.target.value)}
            helperText="Leave empty for current directory"
          />

          <Button
            variant="contained"
            onClick={handleSave}
            sx={{ alignSelf: 'flex-start' }}
          >
            Apply & Restart Agent
          </Button>
        </Box>
      </Paper>

      <Typography variant="h5" gutterBottom sx={{ mt: 4 }}>
        Advanced Settings (Web)
      </Typography>
      <Paper sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Typography variant="body2" color="text.secondary">
            These settings mirror the CLI configuration. Some may not be fully
            implemented in the Web UI yet.
          </Typography>

          {/* General Settings */}
          <Typography variant="h6">General</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <TextField
              label="Max Session Turns"
              type="number"
              defaultValue={-1}
              helperText="-1 for unlimited"
              size="small"
            />
            <TextField
              label="Compression Threshold"
              type="number"
              defaultValue={0.7}
              inputProps={{ step: 0.1, min: 0, max: 1 }}
              size="small"
            />
          </Box>

          {/* UI Settings */}
          <Typography variant="h6" sx={{ mt: 2 }}>
            UI Preferences
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Show Line Numbers</InputLabel>
              <Select value="true" label="Show Line Numbers">
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth size="small">
              <InputLabel>Show Memory Usage</InputLabel>
              <Select value="false" label="Show Memory Usage">
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </Select>
            </FormControl>
          </Box>

          {/* Tools Settings */}
          <Typography variant="h6" sx={{ mt: 2 }}>
            Tools & Security
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Use Ripgrep</InputLabel>
              <Select value="true" label="Use Ripgrep">
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth size="small">
              <InputLabel>Auto Accept Safe Tools</InputLabel>
              <Select value="false" label="Auto Accept Safe Tools">
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </Select>
            </FormControl>
          </Box>
          <TextField
            label="Tool Output Truncation Threshold"
            type="number"
            defaultValue={4000000}
            size="small"
          />

          <Button
            variant="outlined"
            disabled
            sx={{ alignSelf: 'flex-start', mt: 2 }}
          >
            Save Advanced Settings (Coming Soon)
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
