/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback } from 'react';
import { commandRegistry } from '../commands/registry';
import type { CommandContext, CommandResult } from '../commands/types';

interface UseSlashCommandsOptions {
  context: CommandContext;
}

interface UseSlashCommandsReturn {
  isSlashCommand: (input: string) => boolean;
  executeCommand: (input: string) => Promise<CommandResult>;
  getMatchingCommands: (
    prefix: string,
  ) => Array<{ name: string; description: string }>;
  getAllCommands: () => Array<{ name: string; description: string }>;
}

/**
 * Hook for handling slash commands in the chat input
 */
export function useSlashCommands({
  context,
}: UseSlashCommandsOptions): UseSlashCommandsReturn {
  const isSlashCommand = useCallback(
    (input: string): boolean => commandRegistry.isSlashCommand(input),
    [],
  );

  const executeCommand = useCallback(
    async (input: string): Promise<CommandResult> => {
      const parsed = commandRegistry.parseCommand(input);

      if (!parsed) {
        return {
          success: false,
          message: 'Invalid command format',
          action: 'show_message',
        };
      }

      const command = commandRegistry.findCommand(parsed.name);

      if (!command) {
        return {
          success: false,
          message: `Unknown command: /${parsed.name}. Type /help for available commands.`,
          action: 'show_message',
        };
      }

      try {
        const result = await command.execute(context, parsed.args);
        return result;
      } catch (err) {
        return {
          success: false,
          message: `Command error: ${err instanceof Error ? err.message : 'Unknown error'}`,
          action: 'show_message',
        };
      }
    },
    [context],
  );

  const getMatchingCommands = useCallback(
    (prefix: string): Array<{ name: string; description: string }> => {
      const cleanPrefix = prefix.startsWith('/') ? prefix.slice(1) : prefix;
      const commands = commandRegistry.findMatchingCommands(cleanPrefix);
      return commands.map((cmd) => ({
        name: cmd.name,
        description: cmd.description,
      }));
    },
    [],
  );

  const getAllCommands = useCallback((): Array<{
    name: string;
    description: string;
  }> => {
    const commands = commandRegistry.getAllCommands();
    return commands.map((cmd) => ({
      name: cmd.name,
      description: cmd.description,
    }));
  }, []);

  return {
    isSlashCommand,
    executeCommand,
    getMatchingCommands,
    getAllCommands,
  };
}
