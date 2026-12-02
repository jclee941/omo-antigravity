---
name: lsp
description: Use the OmO language-server MCP for real diagnostics, symbols, navigation, rename previews, and formatting.
---

# Language intelligence

Discover the tools of the installed plugin's `omo_lsp` MCP server in Antigravity. Inspect the published input schema for the requested operation, especially position conventions. Send an absolute file path. Use diagnostics for compiler errors, goto-definition and references for navigation, or document/workspace symbols for discovery. Report the actual path, position, symbol and server result. Check diagnostics on the affected file after an edit.

Read-only navigation can run immediately. For a requested bulk rename, first resolve the symbol and inspect its references. Review the proposed edits and exercise the affected entry point. Preserve uncommitted changes. If the server reports a missing language executable or startup problem, use the lsp-setup skill to identify the needed installation or configuration. A missing server must not be described as a clean diagnostic result.

The packaged daemon supports local clients as well as MCP. Native file writes and edits request diagnostics by default and deliver findings on the next model call as a system message. The MCP server holds the daemon for the whole session, so these checks reuse a running language server. A rename or format through the MCP server gets the same check for up to five of the files it changed. The first edit per language still pays that server's start. Set `OMO_AGY_EDIT_DIAGNOSTICS=0` in the launching environment to turn off automatic diagnostics.
