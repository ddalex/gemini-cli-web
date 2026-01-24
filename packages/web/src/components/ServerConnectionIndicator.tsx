/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { Tooltip } from '@mui/material';
import {
  Wifi as ConnectedIcon,
  WifiOff as DisconnectedIcon,
} from '@mui/icons-material';

interface ServerConnectionIndicatorProps {
  connected: boolean;
}

export function ServerConnectionIndicator({
  connected,
}: ServerConnectionIndicatorProps) {
  return (
    <Tooltip
      title={connected ? 'Connected to server' : 'Disconnected from server'}
    >
      {connected ? (
        <ConnectedIcon color="success" />
      ) : (
        <DisconnectedIcon color="error" />
      )}
    </Tooltip>
  );
}
