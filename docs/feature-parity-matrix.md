# Feature Parity Matrix

This document tracks the feature parity between the existing `packages/cli`
(Ink/TUI) and the new `packages/web` (React/Material UI).

| Feature Category       | Feature Name                    | CLI (Ink) | Web (React) | Notes                                                                  |
| :--------------------- | :------------------------------ | :-------: | :---------: | :--------------------------------------------------------------------- |
| **Core Modes**         | Interactive Chat                |    ✅     |     ✅      | The main loop.                                                         |
|                        | Non-Interactive (Pipe/One-shot) |    ✅     |     N/A     | Web is inherently interactive, but API should support single requests. |
|                        | Resume Session (`--resume`)     |    ✅     |     ❌      | Load past conversation.                                                |
|                        | Sandbox Mode                    |    ✅     |     ❌      | Run in isolated environment.                                           |
| **Chat Interface**     | Message Input (Composer)        |    ✅     |     ✅      | Multi-line input.                                                      |
|                        | Chat History Display            |    ✅     |     ✅      | Render user/agent messages.                                            |
|                        | Markdown Rendering              |    ✅     |     ✅      | Syntax highlighting, tables, etc.                                      |
|                        | Streaming Responses             |    ✅     |     ✅      | Real-time text updates.                                                |
|                        | Spinner/Loading State           |    ✅     |     ✅      | Visual feedback during processing.                                     |
|                        | Copy to Clipboard               |    ✅     |     ❌      | Copy code blocks or full messages.                                     |
| **Dialogs & Modals**   | Settings Dialog                 |    ✅     |     ✅      | General config.                                                        |
|                        | Theme Selection                 |    ✅     |     ✅      | Light/Dark/Custom themes.                                              |
|                        | Model Selection                 |    ✅     |     ✅      | Switch LLM models.                                                     |
|                        | Folder Trust                    |    ✅     |     ❌      | Security confirmation for file access.                                 |
|                        | Shell Confirmation              |    ✅     |     ✅      | Approve/Deny shell commands.                                           |
|                        | Auth/Login                      |    ✅     |     ✅      | OAuth flow or ADC.                                                     |
| **System Integration** | Notifications                   |    ✅     |     ❌      | Toast-like messages.                                                   |
|                        | Auto-update Check               |    ✅     |     ❌      | Notify on new version.                                                 |
|                        | File System Access              |    ✅     |     ✅      | Read/Write local files.                                                |
|                        | Git Integration                 |    ✅     |     ❌      | Diff, Commit, Push.                                                    |
|                        | Extensions Management           |    ✅     |     ❌      | Install/List/Configure extensions.                                     |
|                        | MCP Support                     |    ✅     |     ❌      | Model Context Protocol integration.                                    |
| **Commands**           | `/help`                         |    ✅     |     ❌      |                                                                        |
|                        | `/clear`                        |    ✅     |     ❌      | Available via UI button.                                               |
|                        | `/reset`                        |    ✅     |     ❌      |                                                                        |
|                        | `/quit` or `Ctrl+C`             |    ✅     |     ❌      |                                                                        |

## Detailed Feature Breakdown

### Chat Interface

- **CLI**: Uses `Composer` component for input. Supports history navigation
  (Up/Down).
- **Web**: Should use a rich text editor or auto-expanding textarea. Needs to
  support Markdown input?

### Interactive Dialogs

- **CLI**: Uses `DialogManager` to stack dialogs.
- **Web**: Should use MUI `Dialog` component.

### Shell/Tool Execution

- **CLI**: Prompts user with `ShellConfirmationDialog`.
- **Web**: Needs a distinct UI state or Modal to approve sensitive actions.

### File Editing

- **CLI**: Likely spawns external editor or uses basic input for small changes.
- **Web**: Can implement a Monaco Editor (VS Code) instance for a superior
  editing experience.
