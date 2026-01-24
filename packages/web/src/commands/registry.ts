/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { commands } from './index';
import type { SlashCommand } from './types';

/**
 * Registry for slash command lookup
 */
class CommandRegistry {
  private commandMap: Map<string, SlashCommand> = new Map();

  constructor() {
    this.registerCommands();
  }

  private registerCommands(): void {
    for (const cmd of commands) {
      // Register by primary name
      this.commandMap.set(cmd.name.toLowerCase(), cmd);

      // Register by aliases
      if (cmd.aliases) {
        for (const alias of cmd.aliases) {
          this.commandMap.set(alias.toLowerCase(), cmd);
        }
      }
    }
  }

  /**
   * Find a command by name or alias
   */
  findCommand(name: string): SlashCommand | undefined {
    return this.commandMap.get(name.toLowerCase());
  }

  /**
   * Check if input is a slash command
   */
  isSlashCommand(input: string): boolean {
    return input.trim().startsWith('/');
  }

  /**
   * Parse command input into name and arguments
   */
  parseCommand(input: string): { name: string; args: string[] } | null {
    const trimmed = input.trim();
    if (!trimmed.startsWith('/')) {
      return null;
    }

    const parts = trimmed.slice(1).split(/\s+/);
    const name = parts[0] || '';
    const args = parts.slice(1);

    return { name, args };
  }

  /**
   * Get all registered commands (for autocomplete)
   */
  getAllCommands(): SlashCommand[] {
    // Return unique commands (filtering out aliases)
    const seen = new Set<string>();
    const result: SlashCommand[] = [];

    for (const cmd of this.commandMap.values()) {
      if (!seen.has(cmd.name)) {
        seen.add(cmd.name);
        result.push(cmd);
      }
    }

    return result.sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Find commands matching a prefix (for autocomplete)
   */
  findMatchingCommands(prefix: string): SlashCommand[] {
    const lowerPrefix = prefix.toLowerCase();
    const matches: SlashCommand[] = [];
    const seen = new Set<string>();

    for (const [key, cmd] of this.commandMap.entries()) {
      if (key.startsWith(lowerPrefix) && !seen.has(cmd.name)) {
        seen.add(cmd.name);
        matches.push(cmd);
      }
    }

    return matches.sort((a, b) => a.name.localeCompare(b.name));
  }
}

// Singleton instance
export const commandRegistry = new CommandRegistry();
