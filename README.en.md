# AgentPilot Computer Use · 启渊天工

[![Release](https://img.shields.io/badge/release-v3.5.0-blue.svg)](https://github.com/bjtintin1986/dsh-agentpilot-computer-use/releases)
[![License](https://img.shields.io/badge/license-GPL--3.0--or--later%20%7C%20Apache--2.0%20%7C%20MIT-blue.svg)](LICENSE)
[![DSH](https://img.shields.io/badge/DeepSeek%20Harness-plugin-6f42c1.svg)](https://github.com/deepseek-ai)
[![Capy](https://img.shields.io/badge/Capy-Agent%20Plugins%201.1.0-2f6fed.svg)](https://capy.ai)
[![Node](https://img.shields.io/badge/node-%3E%3D22-339933.svg)](package.json)
[![Platform](https://img.shields.io/badge/platform-Windows-lightgrey.svg)](#)
[![MCP](https://img.shields.io/badge/MCP-stdio-blue.svg)](#)
[![Clients](https://img.shields.io/badge/clients-WorkBuddy%20%7C%20ZCode%20%7C%20Qoder%20%7C%20Loomy%20%7C%20OpenCode-2f6fed.svg)](#supported-platforms)
[![Stars](https://img.shields.io/github/stars/bjtintin1986/dsh-agentpilot-computer-use?style=social)](https://github.com/bjtintin1986/dsh-agentpilot-computer-use/stargazers)

[简体中文](README.md) | English

> AgentPilot Computer Use is a **cross-client computer-use plugin**: a native plugin for DSH / AryaCode and a standard Agent Plugins 1.1.0 package for any MCP client — Capy first, plus Claude Code, Codex, Cursor, Grok and Gemini CLI.
> It builds on Vercel's `agent-desktop mcp` (Windows accessibility UIA, 75 desktop tools) and `agent-browser mcp` (web lane, 80 browser tools) behind a thin policy relay that adds a password vault and secure sign-in card, a live browser view with help and approval prompts, and a takeover overlay (framed window + progress panel + global Esc stop).
> It never grabs the mouse or the foreground: the desktop lane is headless UIA by default, so work continues normally while another program owns the foreground.

```
[Desktop]  agent-desktop 1.4.1  ·  75 tools  ·  UIA headless (headed off by default)
[Browser]  agent-browser 0.45.1 ·  80 tools  ·  headless + vault tools
[Bridge]   policy relay         ·  pixel deny-list · downloads · secure card · live view · takeover overlay
[Plugin]   agentpilot-computer-use 3.5.0  ·  DSH plugin · Agent Plugins 1.1.0 · universal MCP entry
```

---

## Contents

- [1. Direct download](#1-direct-download)
- [2. What it is](#2-what-it-is)
- [3. Capabilities](#3-capabilities)
- [4. Settings](#4-settings)
- [5. Architecture](#5-architecture)
- [6. Installation](#6-installation)
- [7. Quick start](#7-quick-start)
- [8. Configuration](#8-configuration)
- [9. Local console and takeover overlay](#9-local-console-and-takeover-overlay)
- [10. Password vault](#10-password-vault)
- [11. Limits and security](#11-limits-and-security)
- [12. Development and tests](#12-development-and-tests)
- [13. Changelog](#13-changelog)
- [14. License](#14-license)
- [15. Disclaimer](#15-disclaimer)

---

## 1. Direct download

**Releases**: <https://github.com/bjtintin1986/dsh-agentpilot-computer-use/releases/tag/v3.5.0>

**Domestic mirrors (in sync)**:

- Gitee: <https://gitee.com/bjtintin1986/dsh-agentpilot-computer-use>
- GitCode: <https://gitcode.com/tintin1986/dsh-agentpilot-computer-use>
- CNB: <https://cnb.cool/tintin1986/dsh-agentpilot-computer-use>

**Domestic update feed (preferred)**: <https://gitee.com/bjtintin1986/dsh-agentpilot-computer-use/raw/main/dsh-latest.json>

| File | Description |
|---|---|
| `agentpilot-computer-use-3.5.0.tgz` | Plugin package (~1.5 MB): `plugin.json` + `mcp.json` (Agent Plugins 1.1.0), `.claude-plugin/`, `.codex-plugin/`, `.cursor-plugin/`, `.grok-plugin/`, `gemini-extension.json`, the universal MCP entry `bin/arya-mcp.mjs`, the DSH host plugin (`index.js` / `client.js`), `skills/arya-desktop/SKILL.md`, the relays and universal host in `mcp/`, and all license and third-party notices |

**One-line install (DSH / AryaCode)**:

```bash
dsh plugin --profile desktop add https://github.com/bjtintin1986/dsh-agentpilot-computer-use/raw/main/agentpilot-computer-use-3.5.0.tgz
```

**Local package install**:

```bash
dsh plugin --profile headless add ./agentpilot-computer-use-3.5.0.tgz
```

**Capy (GitHub plugin)**:

```text
https://capy.ai/settings/mcp?github=https://github.com/bjtintin1986/dsh-agentpilot-computer-use
```

> Restart the client after changing `client.js`, `plugin.json` or `mcp.json`.

---

## 2. What it is

`agentpilot-computer-use` lets an AI operate the user's Windows desktop apps and web pages while keeping sight, questions, approvals and passwords on the user's side:

- **Desktop lane**: `agent-desktop mcp` reads the Windows UI Automation tree and operates controls (`desktop_snapshot`, `desktop_click`, `desktop_type`, `desktop_find`, `desktop_list_windows`, `desktop_batch`, 75 tools). Headless by default: no system mouse movement, no physical input.
- **Browser lane**: `agent-browser mcp`, 80 tools in the default `core,debug,tabs` profile (`agent_browser_open`, `agent_browser_snapshot`, `agent_browser_fill`, `agent_browser_click`, `agent_browser_download`, `agent_browser_wait_for_download`, …) and 161 in `all`. Downloads are plugin-managed and verified on disk.
- **Password vault**: `vault_list` / `vault_get` / `vault_fill` / `vault_request_login` (browser lane). Passwords are encrypted with Windows DPAPI and never reach the model; missing or stale logins open a **secure password card** where the person types the password themselves.
- **Host-answered tools**: `agent_browser_request_user_help` (sign-in, codes, human checks, choices) and `agent_browser_request_approval` (one action, fresh screenshot, **Yes — do it / No — cancel**, a timeout is never a yes). In DSH they are inline cards; in other clients they are served by the local console.
- **Live view and takeover**: while the browser lane works, the local console shows the live page and the person can take control of the real browser and hand it back.
- **Takeover overlay and Esc stop (every client)**: during visible computer work a "Arya is controlling your computer · Esc Stop" banner appears at the top, a progress panel lists each step, and the driven window is framed. The overlay never takes focus or the mouse; Esc stops at once.
- **One plugin for every client**: DSH host (`index.js`), Agent Plugins 1.1.0 manifest (`plugin.json` + `mcp.json`), Claude Code / Codex / Cursor / Grok manifests, a Gemini CLI extension and the universal MCP entry `bin/arya-mcp.mjs`.

### Quick start (any MCP client)

```bash
npx -y agentpilot-computer-use config   # prints an mcpServers JSON with absolute paths
```

Or paste the output of `node bin/arya-mcp.mjs config` into your client's MCP config.

### Supported platforms

| Platform | How to connect / config file | Notes |
|---|---|---|
| DSH / AryaCode | Install the tgz native plugin | Full feature set (settings page, cards, overlay, drive lock) |
| Capy | Agent Plugins 1.1.0 (`plugin.json` + `mcp.json`) | Verified |
| Claude Code | `.claude-plugin/` + `.mcp.json` | Load the plugin folder directly |
| Codex / Cursor / Grok | Respective plugin manifest, or `mcpServers` JSON | Plugin folder or manual config |
| Gemini CLI | `gemini-extension.json` | `gemini extensions install` |
| OpenCode | `mcp.servers` in `~/.config/opencode/opencode.json` | Verified |
| WorkBuddy | `~/.workbuddy/mcp.json` (`mcpServers`) | Verified |
| ZCode | `mcp.servers` in `~/.zcode/cli/config.json` | Config loaded; both servers shown enabled |
| Qoder CN | `~/.qoder-cn/mcp.json` (IDE) / `~/.qoder-cn/settings.json` (CLI) | Verified |
| Loomy | `~/.pi/agent/mcp.json` (`mcpServers`) | Verified |
| SenseTime RaccoonOffice (商汤小浣熊) | `~/.box-agent/config/mcp.json` (`mcpServers`) | Config path confirmed; enable extension permissions in the app to load tools |
| SCNet Client (计算服务) | `%APPDATA%\scnet-client\agent\mcp.json` + `~/.pi/agent/mcp.json` | Config written; verify inside an app session |
| TeleAgent | Import `mcpServers` JSON via the "Custom Connector" UI | No local config file |
| Other stdio MCP clients | JSON from `node bin/arya-mcp.mjs config` | Paste into the client's MCP config |

### Typical uses

| Scenario | How it is used |
|---|---|
| Daily use inside DSH / AryaCode | Install the tgz; Settings → Plugins → Computer Use (settings page, overlay, live cards and built-in Computer Use back-off all apply) |
| Use inside Capy | Install the plugin from GitHub; Capy mounts both stdio MCP servers and the skill automatically |
| Claude Code / Codex / Cursor / Grok / Gemini CLI | The client reads its own plugin manifest, or use the `mcpServers` JSON printed by `node bin/arya-mcp.mjs config` |
| Never give the model a password | Call `vault_request_login`, let the person type into the secure card, then `vault_fill {id}` on the login page |
| Ask the person to confirm an action | Call `agent_browser_request_approval`; or keep all visible desktop/browser work under the overlay and stop with Esc |

---

## 3. Capabilities

| Capability | Description | Location / interface |
|---|---|---|
| Desktop lane | 75 `desktop_*` tools (Windows UIA) | `mcp/policy-relay.mjs desktop` → `agent-desktop mcp` |
| Browser lane | 80 `agent_browser_*` tools by default, 161 with `all` | `mcp/policy-relay.mjs browser` → `agent-browser mcp --tools <profile>` |
| Pixel tools switch | Turning it off denies every screenshot, recording, PDF and page-inspection tool | `settings.pixelTools` |
| Managed downloads | Each download lands in `Downloads\Arya Computer Use\<session>\`, verified on disk before the real path is returned | `mcp/downloads.mjs` |
| Password vault | DPAPI-encrypted, `vault_list` / `vault_get` / `vault_fill` / `vault_request_login` | `mcp/vault*.mjs`, `mcp/secure-login.mjs` |
| Secure password card | Loopback-only password entry card; the model only gets metadata | `mcp/secure-login.mjs` + `mcp/secure-card.html` |
| Help / approval prompts | Blocking tools with a page screenshot and buttons | `mcp/live-hub.mjs` |
| Live view | Page frame stream + snapshots + takeover lease | `mcp/live-hub.mjs` + `mcp/live-panel.html` |
| Takeover overlay | Framed window, top banner, progress panel, global Esc stop | `mcp/takeover.mjs` + `scripts/windows-takeover.*` |
| Universal host | Local console when DSH is absent (`/plugins/arya/universal/`) | `mcp/universal-host.mjs` |
| Universal overlay lease | Each lane relay publishes the activity lease; one overlay host per machine | `mcp/universal-overlay.mjs` |
| Settings page (DSH) | Settings → Plugins → Computer Use | `client.js` + `index.js` |
| Settings page (other clients) | Local console `/plugins/arya/universal/settings` | `mcp/universal-settings.html` |
| Skill | `arya-desktop` usage rules (read before the first call) | `skills/arya-desktop/SKILL.md` |
| Built-in Computer Use back-off | With DSH 0.4+'s `cua` tool enabled the desktop lane withdraws on its own | `mcp/lane-backoff.mjs` |

---

## 4. Settings

### 1. DSH / AryaCode

Settings → Plugins → **Computer Use**: lane status, desktop/browser switches, tool profiles, download folder, pixel tools, real mouse and keyboard (headed), live view and snapshots, overlay look and position, shortcuts, and vault management (view, add, delete saved logins, import/export, clear browser data).

### 2. Other MCP clients

When the browser lane starts it serves a loopback-only console:

```text
http://127.0.0.1:<port>/plugins/arya/universal/
```

- Home: the secure password card (shown automatically when a request waits), the live browser view, and the help/approval cards;
- `/plugins/arya/universal/settings`: a JSON settings editor over the same `%LOCALAPPDATA%\dsh-plugin-arya-desktop\control\settings.json` that DSH uses;
- When a prompt appears the URL opens once in the default browser (`ARYA_UNIVERSAL_NO_BROWSER=1` turns that off); it is also printed on stderr and written to `control/universal-host.json`.

---

## 5. Architecture

```mermaid
flowchart LR
  U[Model / user] --> DSH[DSH host plugin index.js]
  U --> CAPY[Capy / Claude Code / Codex / Cursor / Gemini]
  DSH --> A[arya_desktop relay\nagent-desktop mcp]
  DSH --> B[arya_browser relay\nagent-browser mcp]
  CAPY --> C[bin/arya-mcp.mjs]
  C --> A2[desktop relay]
  C --> B2[browser relay + universal host]
  A2 --> UIA[(Windows UIA)]
  B2 --> CH[(Chrome / Edge)]
  B2 --> UH[local console\nsecure card · live view · settings]
  A2 --> OV[TakeoverControl overlay\nframe · banner · progress · Esc]
  B2 --> OV
  B2 --> V[(DPAPI vault)]
  OV --> F[(activity.json / target.json / settings.json)]
```

### Key implementation points

1. **Thin policy relay**: `mcp/policy-relay.mjs` forwards engine JSON-RPC verbatim and adds only four things: the pixel-tools deny-list, the vault and secure-card tools, download verification and path annotation, and the activity lease for the takeover overlay.
2. **Narrow bridge**: tool names, arguments, descriptions and results are Vercel's own; the plugin never rewrites an engine tool.
3. **DSH host**: `index.js` registers both lanes through `ctx.mcpManager.register` (falling back to `@deepseek-ai/dsh-mcp-client` in-process), plus the skill, settings page, status routes, overlay and driver lock.
4. **Universal host**: with no DSH, `bin/arya-mcp.mjs` starts the relay with `ARYA_UNIVERSAL_HOST=1`; the browser relay serves the loopback console itself (secure card, live view, settings) and answers `vault_request_login`, `agent_browser_request_user_help` and `agent_browser_request_approval` in process.
5. **Universal overlay**: `mcp/universal-overlay.mjs` merges the activity lease per process (the job DSH's activity hook does) and lets exactly one process per machine run `TakeoverControl` (`universal-overlay.lock`). Esc reaches the relay through `onStopped`, which aborts running calls and blocks new ones for 30 s.
6. **No mouse or foreground stealing**: overlay windows use `ShowWithoutActivation` + `WS_EX_NOACTIVATE`, the progress panel is click-through (`WS_EX_TRANSPARENT`) when locked, and the desktop lane defaults to `headedDefault: false` (headless UIA). The overlay appears only for visible work — real mouse/keyboard mode, or a shown browser window.
7. **Engines**: pinned `agent-desktop@1.4.1` and `agent-browser@0.45.1` (Apache-2.0, not vendored). The universal entry runs `npm install --omit=dev` once on first start when `node_modules` is missing.

---

## 6. Installation

### DSH / AryaCode

```bash
dsh plugin --profile desktop add https://github.com/bjtintin1986/dsh-agentpilot-computer-use/raw/main/agentpilot-computer-use-3.5.0.tgz
```

### Capy (recommended: GitHub plugin)

Settings → MCP & plugins → Add your own → GitHub repository: `bjtintin1986/dsh-agentpilot-computer-use`, or install from a thread:

```text
https://capy.ai/settings/mcp?github=https://github.com/bjtintin1986/dsh-agentpilot-computer-use
```

Capy reads the root `plugin.json` (Agent Plugins 1.1.0) and `mcp.json`, registers the `arya-desktop` and `arya-browser` stdio MCP servers and mounts `skills/arya-desktop/SKILL.md`. No API key and no OAuth are needed.

### Claude Code / Codex / Cursor / Grok / Gemini CLI

- Claude Code: `claude --plugin-dir <plugin folder>` — reads `.claude-plugin/plugin.json` and `.mcp.json`.
- Codex / Cursor / Grok: add the folder as a plugin (`.codex-plugin/`, `.cursor-plugin/`, `.grok-plugin/` manifests), or use the manual configuration below.
- Gemini CLI: `gemini extensions install <plugin folder>` (`gemini-extension.json` locates the entry with `${extensionPath}`).

### Any stdio MCP client

```bash
node <plugin folder>/bin/arya-mcp.mjs config
```

The command prints an absolute-path `mcpServers` JSON snippet to paste into the client's MCP configuration (VS Code uses the `"servers"` key). Or write it by hand:

```json
{
  "mcpServers": {
    "arya-desktop": { "command": "node", "args": ["<plugin folder>/bin/arya-mcp.mjs", "desktop"] },
    "arya-browser": { "command": "node", "args": ["<plugin folder>/bin/arya-mcp.mjs", "browser"] }
  }
}
```

### Self-check

```bash
node bin/arya-mcp.mjs doctor     # Node version, dependencies, engine binaries, console URL
node bin/arya-mcp.mjs settings   # settings file path and current console URL
node bin/arya-mcp.mjs config     # mcpServers JSON with absolute paths
```

---

## 7. Quick start

1. Start the client and let the model read the `arya-desktop` skill (Capy and Claude Code load it automatically; other clients can reference it manually).
2. Call `vault_list` first. If no saved login fits, use the secure password card through `vault_request_login`; the model never touches the password.
3. Desktop work: `desktop_snapshot` → `desktop_click` / `desktop_type` / `desktop_find`; use `desktop_batch` for several steps at once.
4. Web work: `agent_browser_open` → `agent_browser_snapshot` → `agent_browser_fill` / `agent_browser_click`; call `agent_browser_request_user_help` when the person must help.
5. Visible work shows the overlay; Esc stops it immediately and it resumes after 30 s; only one conversation drives the computer at a time.

---

## 8. Configuration

Settings file: `%LOCALAPPDATA%\dsh-plugin-arya-desktop\control\settings.json` (shared by the DSH settings page and the universal console). Main keys:

| Key | Default | Description |
|---|---|---|
| `pixelTools` | `true` | Expose screenshot/record/PDF capture tools; off denies every capture call |
| `headedDefault` | `false` | Desktop lane uses real mouse and keyboard (`--headed`); default UIA headless, no mouse grab |
| `overlayDefault` | `true` | Clear the framed target when the driven window is left |
| `driverLockEnabled` | `true` | Only one conversation drives the computer at a time |
| `browserTools` | `core,debug,tabs` | Browser tool profile (80 tools); `all` is 161 |
| `browserHeaded` | `false` | Show the browser window (the overlay appears only when it is shown) |
| `browserDownloadPath` | `~/Downloads/Arya Computer Use` | Managed download folder; empty turns it off |
| `browserRememberSessions` | `true` | Session persistence (mutually exclusive with allowed domains) |
| `browserAllowedDomains` | empty | Domain allow-list |
| `progressOverlayEnabled` / `progressOverlayLocked` | `true` / `true` | Progress overlay and click-through lock |
| `stopShortcut` | empty | Custom stop shortcut (Esc is always reserved) |
| `liveViewEnabled` / `snapshotsEnabled` | `true` / `true` | Live view and step snapshots |
| `pixelTools` applies on the next call; lane-level settings need that MCP server restarted (DSH restarts the lane automatically on save) |

Full fields and values: [docs/clients.md](docs/clients.md) and [docs/3.0.0.md](docs/3.0.0.md).

---

## 9. Local console and takeover overlay

- The console listens on `127.0.0.1` only, with Host/Origin same-origin guards and a per-launch capability token; it disappears when the MCP process exits.
- The overlay (banner + progress panel + framed window) is the same `windows-takeover.ps1` / `.cs` DSH uses; every client shares the same `activity.json` / `target.json`; exactly one overlay host runs per machine.
- Headless browser calls draw nothing and take the quiet lease (the driver lock and Esc stop still apply), exactly like DSH 3.0.1.

---

## 10. Password vault

- Passwords are encrypted with Windows DPAPI (current user) in `%LOCALAPPDATA%\dsh-plugin-arya-desktop\vault\vault.json`; the model can list metadata and fill them on a matching site, but **never** sees a password.
- `vault_request_login` accepts metadata only; the person types the password in the secure card, it is stored encrypted, and the tool returns entry metadata only.
- Each saved login has its own browser lane (`login-v-<id>`), so cookies of two accounts never mix.
- With allowed domains set, "Remember browser sessions" pauses (an engine limit).

---

## 11. Limits and security

- **Platform**: the desktop lane is Windows-only (UIA); the browser lane runs cross-platform; the plugin targets Windows.
- **Node**: Node.js ≥ 22 is required on the machine, with `node` and `npm` available (the two pinned engines install automatically on first start).
- **Without DSH**: the in-chat live card, the DSH settings page, built-in Computer Use back-off and the driver lock exist only in the DSH host; other clients get the local console, the overlay and Esc stop, with full tool and vault support.
- **Credentials**: the plugin reads and stores no third-party API keys; only locally DPAPI-encrypted login credentials.
- **Audit and logs**: the relay writes tool calls to `control/audit.jsonl`; no password or typed value is ever written there.
- **Routes**: the secure card, vault routes and console routes accept loopback and same-origin requests only; anything external is refused.
- **Scope of power**: the model can operate your desktop and browser. Use it only in trusted sessions and keep an eye on the screen while the overlay is showing; press Esc to stop at any time.

---

## 12. Development and tests

```bash
npm install              # pinned engines and dev dependencies
npm run check            # syntax check (node --check)
npm test                 # full test suite (Node test runner)
npm run verify:package   # verify the npm package includes every runtime path
```

- Source: `mcp/` (relay, vault, live view, universal host, universal overlay), `scripts/` (Windows helper and check scripts), `test/` (328 tests), `docs/` (design notes).
- Universal entry subcommands: `desktop` / `browser` / `config` / `doctor` / `settings`.
- Issues: <https://github.com/bjtintin1986/dsh-agentpilot-computer-use/issues>.

---

## 13. Changelog

- **3.5.0**: cross-client port (Agent Plugins 1.1.0 manifests, Claude Code / Codex / Cursor / Grok / Gemini manifests, universal entry `bin/arya-mcp.mjs`, universal host console, takeover overlay and Esc stop available in every client), renamed to AgentPilot Computer Use.
- **3.4.0**: DSH's built-in Computer Use makes the desktop lane withdraw automatically.
- **3.3.0**: the vault holds credentials only; each saved login has its own browser lane.
- **3.2.x**: security hardening (capability tokens on loopback routes, site checks, passwords never echoed).
- **3.1.0**: live view, user takeover and approval prompts with a picture.
- **3.0.x**: full browser tool surface, managed downloads, rebuilt settings page, overlay only for visible work.

Full history: [CHANGELOG.md](CHANGELOG.md).

---

## 14. License

This project is triple-licensed — you may use, modify and distribute it under any one of:

1. **GNU General Public License v3.0 or later** (GPL-3.0-or-later) — see [LICENSE-GPL-3.0](LICENSE-GPL-3.0)
2. **Apache License 2.0** — see [LICENSE-APACHE-2.0](LICENSE-APACHE-2.0)
3. **MIT License** — see [LICENSE-MIT](LICENSE-MIT)

- Copyright (c) 2026 KonnectSuite (original `dsh-arya-computer-use`)
- Copyright (c) 2027 西装暴徒 (modifications: cross-client port and rename)

Third-party notices: [NOTICE.md](NOTICE.md):
- the takeover helper design is adapted from `dsh-computer-use-win` and `windows-computer-use` (MIT, Yu-tao-Li / cgissing);
- the desktop and browser engines `agent-desktop@1.4.1` and `agent-browser@0.45.1` are Apache-2.0 npm dependencies from Vercel Labs, pinned and not vendored;
- the original `dsh-arya-computer-use` code is KonnectSuite's MIT-licensed code and its copyright and permission notices are preserved in full.

SPDX-License-Identifier: GPL-3.0-or-later OR Apache-2.0 OR MIT

---

## 15. Disclaimer

This software is provided "as is", without warranty of any kind, express or implied, including but not limited to merchantability, fitness for a particular purpose and non-infringement. Any consequence of letting an AI operate your computer and browser is your own responsibility; do not use it on systems you are not authorized to control, and remember you can stop it at any time with Esc. The full terms are in [LICENSE](LICENSE) and the three license texts.
