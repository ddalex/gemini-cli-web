/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SlashCommand, CommandContext, CommandResult } from './types';

/**
 * /help - Show available commands
 */
const helpCommand: SlashCommand = {
  name: 'help',
  aliases: ['?', 'commands'],
  description: 'Show available commands',
  execute: (): CommandResult => {
    const helpText = `
**Available Commands**

| Command | Description |
|---------|-------------|
| /help | Show this help message |
| /clear | Clear chat history |
| /resume | Browse and resume saved sessions |
| /save | Save current session |
| /settings | Open settings panel |
| /theme | Toggle light/dark theme |
| /model | Show or change current model |
| /stats | Show session statistics |

Type a command to execute it.
    `.trim();

    return {
      success: true,
      message: helpText,
      action: 'show_message',
    };
  },
};

/**
 * /clear - Clear chat history
 */
const clearCommand: SlashCommand = {
  name: 'clear',
  aliases: ['cls'],
  description: 'Clear chat history',
  execute: (context: CommandContext): CommandResult => {
    context.clearChat();
    return {
      success: true,
      message: 'Chat cleared',
      action: 'clear',
    };
  },
};

/**
 * /resume - Open session browser
 */
const resumeCommand: SlashCommand = {
  name: 'resume',
  aliases: ['sessions', 'history'],
  description: 'Browse and resume saved sessions',
  execute: (context: CommandContext): CommandResult => {
    context.openSessionBrowser();
    return {
      success: true,
      action: 'open_view',
    };
  },
};

/**
 * /save - Save current session
 */
const saveCommand: SlashCommand = {
  name: 'save',
  description: 'Save current session',
  execute: async (): Promise<CommandResult> => {
    try {
      const res = await fetch('/api/sessions/save', { method: 'POST' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save session');
      }
      return {
        success: true,
        message: 'Session saved successfully',
        action: 'show_message',
      };
    } catch (err) {
      return {
        success: false,
        message: `Failed to save: ${err instanceof Error ? err.message : 'Unknown error'}`,
        action: 'show_message',
      };
    }
  },
};

/**
 * /settings - Open settings panel
 */
const settingsCommand: SlashCommand = {
  name: 'settings',
  aliases: ['config', 'preferences'],
  description: 'Open settings panel',
  execute: (context: CommandContext): CommandResult => {
    context.openSettings();
    return {
      success: true,
      action: 'open_view',
    };
  },
};

/**
 * /theme - Change theme
 */
const themeCommand: SlashCommand = {
  name: 'theme',
  aliases: ['dark', 'light'],
  description: 'Change theme',
  usage: '/theme [theme_name]',
  execute: (context: CommandContext, args: string[]): CommandResult => {
    const requestedTheme = args[0]?.toLowerCase();

    // If a specific theme is requested
    if (requestedTheme) {
      if (context.availableThemes.includes(requestedTheme)) {
        context.setTheme(requestedTheme);
        return {
          success: true,
          message: `Theme set to ${requestedTheme}`,
          action: 'show_message',
        };
      }
      return {
        success: false,
        message: `Unknown theme: ${requestedTheme}. Available themes: ${context.availableThemes.join(', ')}`,
        action: 'show_message',
      };
    }

    // Toggle between light and dark
    const newTheme = context.currentTheme === 'light' ? 'dark' : 'light';
    context.setTheme(newTheme);
    return {
      success: true,
      message: `Theme switched to ${newTheme}`,
      action: 'show_message',
    };
  },
};

/**
 * /model - Show or change model
 */
const modelCommand: SlashCommand = {
  name: 'model',
  description: 'Show current model',
  usage: '/model',
  execute: (context: CommandContext): CommandResult => ({
    success: true,
    message: `Current model: **${context.currentModel}**`,
    action: 'show_message',
  }),
};

/**
 * /stats - Show session statistics
 */
const statsCommand: SlashCommand = {
  name: 'stats',
  aliases: ['info'],
  description: 'Show session statistics',
  execute: (context: CommandContext): CommandResult => {
    const duration = context.sessionStartTime
      ? Math.round(
          (Date.now() - context.sessionStartTime.getTime()) / 1000 / 60,
        )
      : 0;

    const statsText = `
**Session Statistics**

- Messages: ${context.messageCount}
- Duration: ${duration} minutes
- Model: ${context.currentModel}
- Theme: ${context.currentTheme}
    `.trim();

    return {
      success: true,
      message: statsText,
      action: 'show_message',
    };
  },
};

/**
 * All available commands
 */
export const commands: SlashCommand[] = [
  helpCommand,
  clearCommand,
  resumeCommand,
  saveCommand,
  settingsCommand,
  themeCommand,
  modelCommand,
  statsCommand,
];

export type { SlashCommand, CommandContext, CommandResult };
