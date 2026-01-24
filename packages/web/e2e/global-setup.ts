/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { MockGeminiServer } from './mock-server';

let mockServer: MockGeminiServer;

async function globalSetup() {
  mockServer = new MockGeminiServer();
  await mockServer.start(3801);

  // Return teardown function
  return async () => {
    await mockServer.stop();
  };
}

export default globalSetup;
