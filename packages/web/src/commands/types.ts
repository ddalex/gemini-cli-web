/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Context available to slash commands during execution
 */
export interface CommandContext {
  // Actions
  clearChat: () => void;
  openSettings: () => void;
  openSessionBrowser: () => void;
  setTheme: (themeName: string) => void;
  sendToAgent: (message: string) => void;
  addSystemMessage: (content: string) => void;

  // State access
  currentTheme: string;
  availableThemes: string[];
  currentModel: string;
  messageCount: number;
  sessionStartTime: Date | null;
}

/**
 * Result returned from command execution
 */
export interface CommandResult {
  success: boolean;
  message?: string;
  action?: 'show_message' | 'open_view' | 'clear' | 'none';
}

/**
 * Definition of a slash command
 */
export interface SlashCommand {
  name: string;
  aliases?: string[];
  description: string;
  usage?: string;
  execute: (
    context: CommandContext,
    args: string[],
  ) => CommandResult | Promise<CommandResult>;
}
