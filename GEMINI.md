# Arya Computer Use (Gemini CLI extension)

This extension connects Gemini CLI to the Arya Computer Use plugin's two MCP
lanes through its own universal entry point (`bin/arya-mcp.mjs`):

- `arya-desktop` — `agent-desktop mcp`, the Windows accessibility (UIA) desktop
  lane: `desktop_snapshot`, `desktop_click`, `desktop_type`, `desktop_find`,
  `desktop_list_windows`, `desktop_skills_get` and the rest of its 75 tools.
- `arya-browser` — `agent-browser mcp`, the web lane
  (`agent_browser_open`, `agent_browser_snapshot`, `agent_browser_fill`,
  `agent_browser_click`, …) plus the plugin's four vault tools
  (`vault_list`, `vault_get`, `vault_fill`, `vault_request_login`) and the
  blocking `agent_browser_request_user_help` / `agent_browser_request_approval`
  prompts.

Read the full workflow before the first call:
`skills/arya-desktop/SKILL.md` (saved-login vault rules, the browser lane's
everyday tool surface, and how to ask the person for help or a password).

Quick rules:

- Call `vault_list` before saying you cannot sign in to a site, and never ask
  the person for a password in chat. Call `vault_request_login` so the person
  types it into the secure card (opens in the default browser on
  `http://127.0.0.1:<port>/plugins/arya/universal/`), then `vault_fill {id}` on
  the login page.
- The browser lane's live view and the help/approval prompts are served by the
  same local console page; the URL is printed on the MCP server's stderr and
  written to `%LOCALAPPDATA%\dsh-plugin-arya-desktop\control\universal-host.json`.
- Settings (browser tool surface, headed mode, pixel tools, downloads, …) live
  in `%LOCALAPPDATA%\dsh-plugin-arya-desktop\control\settings.json` and can be
  edited at the console's `/plugins/arya/universal/settings` page.
