# 启渊天工 · AgentPilot Computer Use

[![Release](https://img.shields.io/badge/release-v3.5.0-blue.svg)](https://github.com/bjtintin1986/dsh-agentpilot-computer-use/releases)
[![License](https://img.shields.io/badge/license-GPL--3.0--or--later%20%7C%20Apache--2.0%20%7C%20MIT-blue.svg)](LICENSE)
[![DSH](https://img.shields.io/badge/DeepSeek%20Harness-plugin-6f42c1.svg)](https://github.com/deepseek-ai)
[![Capy](https://img.shields.io/badge/Capy-Agent%20Plugins%201.1.0-2f6fed.svg)](https://capy.ai)
[![Node](https://img.shields.io/badge/node-%3E%3D22-339933.svg)](package.json)
[![Platform](https://img.shields.io/badge/platform-Windows-lightgrey.svg)](#)
[![MCP](https://img.shields.io/badge/MCP-stdio-blue.svg)](#)
[![Clients](https://img.shields.io/badge/clients-WorkBuddy%20%7C%20ZCode%20%7C%20Qoder%20%7C%20Loomy%20%7C%20OpenCode-2f6fed.svg)](#支持平台)
[![Stars](https://img.shields.io/github/stars/bjtintin1986/dsh-agentpilot-computer-use?style=social)](https://github.com/bjtintin1986/dsh-agentpilot-computer-use/stargazers)

简体中文 | [English](README.en.md)

> 启渊天工（AgentPilot Computer Use）是一套**全客户端电脑操控插件**：在 DSH / AryaCode 里是原生插件，在 Capy、Claude Code、Codex、Cursor、Grok、Gemini CLI 等任何 MCP 客户端里是标准 Agent Plugins 1.1.0 插件包。
> 基于 Vercel 的 `agent-desktop mcp`（Windows 辅助功能 UIA，75 个桌面工具）和 `agent-browser mcp`（网页通道，80 个浏览器工具），外面只加一层很薄的策略中继：密码保险库与安全密码卡、实时画面与批准/求助提示、接管浮层（框选窗口 + 进度面板 + 全局 Esc 停止）。
> 默认不抢鼠标、不抢前台，无头模式在后台通过 UIA 驱动桌面，前台被别的程序占着也能正常运行。

```
[Desktop]  agent-desktop 1.4.1  ·  75 tools  ·  UIA headless (headed off by default)
[Browser]  agent-browser 0.45.1 ·  80 tools  ·  headless + vault tools
[Bridge]   policy relay         ·  pixel deny-list · downloads · secure card · live view · takeover overlay
[Plugin]   agentpilot-computer-use 3.5.0  ·  DSH plugin · Agent Plugins 1.1.0 · universal MCP entry
```

---

## 目录

- [一、直接下载](#一直接下载)
- [二、这是什么](#二这是什么)
- [三、能力一览](#三能力一览)
- [四、设置面板](#四设置面板)
- [五、架构与原理](#五架构与原理)
- [六、安装](#六安装)
- [七、快速开始](#七快速开始)
- [八、配置说明](#八配置说明)
- [九、本机控制台与接管浮层](#九本机控制台与接管浮层)
- [十、密码保险库](#十密码保险库)
- [十一、限制与安全说明](#十一限制与安全说明)
- [十二、开发与测试](#十二开发与测试)
- [十三、更新日志](#十三更新日志)
- [十四、许可](#十四许可)
- [十五、免责声明](#十五免责声明)

---

## 一、直接下载

**发布页**：<https://github.com/bjtintin1986/dsh-agentpilot-computer-use/releases/tag/v3.5.0>

**国内镜像（同步）**：

- Gitee：<https://gitee.com/bjtintin1986/dsh-agentpilot-computer-use>
- GitCode：<https://gitcode.com/tintin1986/dsh-agentpilot-computer-use>
- CNB：<https://cnb.cool/tintin1986/dsh-agentpilot-computer-use>

**国内更新线路（优先）**：<https://gitee.com/bjtintin1986/dsh-agentpilot-computer-use/raw/main/dsh-latest.json>

| 文件 | 说明 |
|---|---|
| `agentpilot-computer-use-3.5.0.tgz` | 插件安装包（约 1.5 MB），包含完整插件：`plugin.json` + `mcp.json`（Agent Plugins 1.1.0）、`.claude-plugin/`、`.codex-plugin/`、`.cursor-plugin/`、`.grok-plugin/`、`gemini-extension.json`、`bin/arya-mcp.mjs` 通用 MCP 入口、DSH 宿主插件（`index.js` / `client.js`）、`skills/arya-desktop/SKILL.md`、`mcp/` 中继与通用宿主、许可证与第三方声明 |

**一键安装（DSH / AryaCode）**：

```bash
dsh plugin --profile desktop add https://github.com/bjtintin1986/dsh-agentpilot-computer-use/raw/main/agentpilot-computer-use-3.5.0.tgz
```

**本地安装包安装**：

```bash
dsh plugin --profile headless add ./agentpilot-computer-use-3.5.0.tgz
```

**Capy 安装（GitHub 插件）**：

```text
https://capy.ai/settings/mcp?github=https://github.com/bjtintin1986/dsh-agentpilot-computer-use
```

> 修改 `client.js`、`plugin.json` 或 `mcp.json` 后需要重启对应客户端才会加载新版。

---

## 二、这是什么

`agentpilot-computer-use`（启渊天工）让 AI 直接操作用户的 Windows 桌面应用和网页，同时把「看、问、批准、密码」都留在用户这一侧：

- **桌面通道**：`agent-desktop mcp`，通过 Windows UI Automation 读取界面树并操作控件（`desktop_snapshot`、`desktop_click`、`desktop_type`、`desktop_find`、`desktop_list_windows`、`desktop_batch` 等 75 个工具）。默认无头（不移动系统鼠标、不发送物理键鼠）。
- **浏览器通道**：`agent-browser mcp`，默认档位 `core,debug,tabs` 列 80 个工具（`agent_browser_open`、`agent_browser_snapshot`、`agent_browser_fill`、`agent_browser_click`、`agent_browser_download`、`agent_browser_wait_for_download` 等），`all` 档位 161 个。下载由插件托管并在磁盘核实。
- **密码保险库**：`vault_list` / `vault_get` / `vault_fill` / `vault_request_login`（浏览器通道）。密码用 Windows DPAPI 加密保存，模型永远看不到密码；缺失或失效的登录会让用户在**安全密码卡**里自己输入。
- **宿主应答工具**：`agent_browser_request_user_help`（登录、验证码、人机检查、选择）和 `agent_browser_request_approval`（单个动作，带新鲜截图，**Yes — do it / No — cancel**，超时永不算同意），在 DSH 里内嵌卡片，在其他客户端里走本机控制台。
- **实时画面与接管**：浏览器通道工作时，本机控制台显示页面实时画面，用户可接管真实的浏览器窗口（点击/按键/滚轮）再交还。
- **接管浮层与 Esc 停止（所有客户端）**：执行可见的电脑操作时，屏幕顶部出现「Arya is controlling your computer · Esc Stop」胶囊，右上角进度面板列出每一步动作，并框出被驱动的窗口；浮层不抢焦点、不接收鼠标，按 Esc 立即中止。
- **一份插件，全客户端可用**：DSH 宿主（`index.js`）、Agent Plugins 1.1.0 清单（`plugin.json` + `mcp.json`）、Claude Code / Codex / Cursor / Grok 清单、Gemini CLI 扩展和通用 MCP 入口 `bin/arya-mcp.mjs`。

### 快速开始（任何 MCP 客户端）

```bash
npx -y agentpilot-computer-use config   # 输出带绝对路径的 mcpServers JSON
```

或者把 `node bin/arya-mcp.mjs config` 的输出直接粘贴到客户端的 MCP 配置里。

### 支持平台

| 平台 | 接入方式 / 配置文件 | 说明 |
|---|---|---|
| DSH / AryaCode | 安装 tgz 原生插件 | 完整功能（设置页、卡片、浮层、驱动锁） |
| Capy | Agent Plugins 1.1.0（`plugin.json` + `mcp.json`） | 已实测通过 |
| Claude Code | `.claude-plugin/` + `.mcp.json` | 插件目录直接加载 |
| Codex / Cursor / Grok | 各自插件清单，或 `mcpServers` JSON | 插件目录或手动配置 |
| Gemini CLI | `gemini-extension.json` | `gemini extensions install` |
| OpenCode | `mcp.servers`（`~/.config/opencode/opencode.json`） | 已实测通过 |
| WorkBuddy | `~/.workbuddy/mcp.json`（`mcpServers`） | 已实测通过 |
| ZCode | `~/.zcode/cli/config.json` 的 `mcp.servers` | 配置已加载并显示两个服务器 |
| Qoder CN | `~/.qoder-cn/mcp.json`（IDE）/ `~/.qoder-cn/settings.json`（CLI） | 已实测通过 |
| Loomy | `~/.pi/agent/mcp.json`（`mcpServers`） | 已实测通过 |
| 商汤小浣熊（RaccoonOffice） | `~/.box-agent/config/mcp.json`（`mcpServers`） | 配置文件位置已确认，工具加载需在应用内启用扩展权限后确认 |
| 计算服务（SCNet） | `%APPDATA%\scnet-client\agent\mcp.json` + `~/.pi/agent/mcp.json` | 配置已写入，待应用会话内确认 |
| TeleAgent | 界面「自定义连接器」导入 `mcpServers` JSON | 不读取本地配置文件 |
| 其他支持 stdio MCP 的客户端 | `node bin/arya-mcp.mjs config` 输出的 JSON | 直接粘贴到客户端的 MCP 配置 |

### 适用场景

| 场景 | 使用方式 |
|---|---|
| DSH / AryaCode 里日常使用 | 安装 tgz，设置 → 插件 → Computer Use（设置页、接管浮层、实时卡片、内置 Computer Use 让路全部生效） |
| Capy 里使用 | 从 GitHub 安装插件，Capy 自动挂载两个 stdio MCP 服务器和技能 |
| Claude Code / Codex / Cursor / Grok / Gemini CLI | 客户端读取各自的插件清单，或直接用 `node bin/arya-mcp.mjs config` 输出的 mcpServers JSON |
| 不想把密码给模型 | 调用 `vault_request_login`，让用户在安全密码卡里输入；之后 `vault_fill {id}` 一步填入 |
| 需要用户确认动作 | 调用 `agent_browser_request_approval`；或者整套桌面/浏览器操作都在浮层下可见、可按 Esc 中止 |

---

## 三、能力一览

| 能力 | 说明 | 位置 / 接口 |
|---|---|---|
| 桌面通道 | 75 个 `desktop_*` 工具（Windows UIA） | `mcp/policy-relay.mjs desktop` → `agent-desktop mcp` |
| 浏览器通道 | 默认 80 个 `agent_browser_*` 工具，`all` 161 个 | `mcp/policy-relay.mjs browser` → `agent-browser mcp --tools <profile>` |
| 像素工具开关 | 关闭后所有截图/录屏/PDF/页面截取类工具都被拒绝 | `settings.pixelTools` |
| 托管下载 | 每个下载落到 `Downloads\Arya Computer Use\<会话>\`，磁盘核实后返回真实路径 | `mcp/downloads.mjs` |
| 密码保险库 | DPAPI 加密，`vault_list` / `vault_get` / `vault_fill` / `vault_request_login` | `mcp/vault*.mjs`，`mcp/secure-login.mjs` |
| 安全密码卡 | 本机回环路由上的密码输入卡，模型只拿到元数据 | `mcp/secure-login.mjs` + `mcp/secure-card.html` |
| 求助 / 批准提示 | 阻塞式工具，带页面截图与按钮 | `mcp/live-hub.mjs` |
| 实时画面 | 页面帧流 + 快照 + 接管租约 | `mcp/live-hub.mjs` + `mcp/live-panel.html` |
| 接管浮层 | 框选窗口、顶部胶囊、进度面板、全局 Esc 停止 | `mcp/takeover.mjs` + `scripts/windows-takeover.*` |
| 通用宿主 | 无 DSH 时的本机控制台（`/plugins/arya/universal/`） | `mcp/universal-host.mjs` |
| 通用浮层租约 | 各通道 relay 写活动租约，单机只跑一个浮层宿主 | `mcp/universal-overlay.mjs` |
| 设置页（DSH） | 设置 → 插件 → Computer Use | `client.js` + `index.js` |
| 设置页（其他客户端） | 本机控制台 `/plugins/arya/universal/settings` | `mcp/universal-settings.html` |
| 技能 | `arya-desktop` 使用规则（先读技能再用工具） | `skills/arya-desktop/SKILL.md` |
| 内置 Computer Use 让路 | DSH 0.4+ 的 `cua` 工具开启时自动停用桌面通道 | `mcp/lane-backoff.mjs` |

---

## 四、设置面板

### 1. DSH / AryaCode

设置 → 插件 → **Computer Use**：通道状态、桌面/浏览器开关、工具档位、下载目录、像素工具、真实鼠标和键盘（headed）、实时画面与快照、浮层外观与位置、快捷键、保险库管理（查看/添加/删除保存的登录、导入导出、清除浏览器数据）等。

### 2. 其他 MCP 客户端

浏览器通道启动时会在本机起一个只监听 `127.0.0.1` 的控制台：

```text
http://127.0.0.1:<端口>/plugins/arya/universal/
```

- 首页：安全密码卡（有请求时自动出现）、浏览器实时画面、帮助 / 批准卡片；
- `/plugins/arya/universal/settings`：JSON 设置编辑器（与 DSH 同一份 `%LOCALAPPDATA%\dsh-plugin-arya-desktop\control\settings.json`）；
- 出现提示时会自动用默认浏览器打开（`ARYA_UNIVERSAL_NO_BROWSER=1` 可关闭），地址同时写到 stderr 和 `control/universal-host.json`。

---

## 五、架构与原理

```mermaid
flowchart LR
  U[模型 / 用户] --> DSH[DSH 宿主插件 index.js]
  U --> CAPY[Capy / Claude Code / Codex / Cursor / Gemini]
  DSH --> A[arya_desktop relay\nagent-desktop mcp]
  DSH --> B[arya_browser relay\nagent-browser mcp]
  CAPY --> C[bin/arya-mcp.mjs]
  C --> A2[desktop relay]
  C --> B2[browser relay + universal host]
  A2 --> UIA[(Windows UIA)]
  B2 --> CH[(Chrome / Edge)]
  B2 --> UH[本机控制台\nsecure card · live view · settings]
  A2 --> OV[接管浮层 TakeoverControl\n框选 · 胶囊 · 进度 · Esc]
  B2 --> OV
  B2 --> V[(DPAPI vault)]
  OV --> F[(activity.json / target.json / settings.json)]
```

### 关键实现

1. **薄策略中继**：`mcp/policy-relay.mjs` 原样转发引擎 JSON-RPC。只做四件事：像素工具拒绝列表、安全密码卡/保险库工具、下载结果核实与路径回填、把活动写入接管浮层租约。
2. **窄桥接原则**：工具名称、参数、描述、结果都是 Vercel 引擎原样；插件不重写任何引擎工具。
3. **DSH 宿主**：`index.js` 通过 `ctx.mcpManager.register` 注册两个通道（无此服务时退回 `@deepseek-ai/dsh-mcp-client` 进程内挂载），注册技能、设置页、状态路由、接管浮层和驱动锁。
4. **通用宿主**：没有 DSH 时，`bin/arya-mcp.mjs` 启动中继并设置 `ARYA_UNIVERSAL_HOST=1`；浏览器通道的中继自己起回环 HTTP 服务，提供安全密码卡、实时画面、设置页，并在进程内应答 `vault_request_login`、`agent_browser_request_user_help`、`agent_browser_request_approval`。
5. **通用浮层**：`mcp/universal-overlay.mjs` 在活动文件里按进程合并租约（类似原来的 DSH 活动钩子），单机只允许一个进程运行 `TakeoverControl`（`universal-overlay.lock`）；接入/断开时自动写/清理租约，Esc 停止通过 `onStopped` 回传中继，中止在途调用并阻塞 30 秒。
6. **不抢鼠标、不抢前台**：浮层窗口 `ShowWithoutActivation` + `WS_EX_NOACTIVATE`，进度面板默认 `WS_EX_TRANSPARENT`（锁定态点击穿透）；桌面通道默认 `headedDefault: false`（UIA 后台操作），浏览器默认无头。只有开启真实键鼠或浏览器显示窗口时才会出现浮层。
7. **引擎依赖**：固定版本 `agent-desktop@1.4.1`、`agent-browser@0.45.1`（Apache-2.0，不内嵌源码）；通用入口首次启动会在缺少 `node_modules` 时自动 `npm install --omit=dev` 一次。

---

## 六、安装

### DSH / AryaCode

```bash
dsh plugin --profile desktop add https://github.com/bjtintin1986/dsh-agentpilot-computer-use/raw/main/agentpilot-computer-use-3.5.0.tgz
```

### Capy（推荐从 GitHub 安装）

Settings → MCP & plugins → Add your own → GitHub repository 填 `bjtintin1986/dsh-agentpilot-computer-use`，或在会话里让 Capy 安装：

```text
https://capy.ai/settings/mcp?github=https://github.com/bjtintin1986/dsh-agentpilot-computer-use
```

Capy 读取根目录的 `plugin.json`（Agent Plugins 1.1.0）和 `mcp.json`，自动注册 `arya-desktop`、`arya-browser` 两个 stdio MCP 服务器并挂上 `skills/arya-desktop/SKILL.md`。无需 API Key、无需 OAuth。

### Claude Code / Codex / Cursor / Grok / Gemini CLI

- Claude Code：`claude --plugin-dir <插件目录>`，读取 `.claude-plugin/plugin.json` 与 `.mcp.json`。
- Codex / Cursor / Grok：添加本目录为插件（对应 `.codex-plugin/`、`.cursor-plugin/`、`.grok-plugin/` 清单），或用下面的人工配置。
- Gemini CLI：`gemini extensions install <插件目录>`（`gemini-extension.json` 用 `${extensionPath}` 定位入口）。

### 任何支持 stdio MCP 的客户端

```bash
node <插件目录>/bin/arya-mcp.mjs config
```

输出带绝对路径的 `mcpServers` JSON，粘贴到客户端的 MCP 配置即可（VS Code 用 `"servers"` 键）。也可以手写：

```json
{
  "mcpServers": {
    "arya-desktop": { "command": "node", "args": ["<插件目录>/bin/arya-mcp.mjs", "desktop"] },
    "arya-browser": { "command": "node", "args": ["<插件目录>/bin/arya-mcp.mjs", "browser"] }
  }
}
```

### 自检

```bash
node bin/arya-mcp.mjs doctor     # Node 版本、依赖、引擎二进制、控制台地址
node bin/arya-mcp.mjs settings   # 设置文件路径、当前控制台地址
node bin/arya-mcp.mjs config     # mcpServers JSON（绝对路径）
```

---

## 七、快速开始

1. 启动客户端，让模型先读技能 `arya-desktop`（Capy / Claude Code 自动加载；其他客户端可手动引用）。
2. 让模型调用 `vault_list` 看有没有已保存的登录；没有就让用户走安全密码卡（`vault_request_login`），模型永远不接触密码。
3. 桌面操作：`desktop_snapshot` → `desktop_click` / `desktop_type` / `desktop_find`；需要一次做多步用 `desktop_batch`。
4. 网页操作：`agent_browser_open` → `agent_browser_snapshot` → `agent_browser_fill` / `agent_browser_click`；需要用户帮忙时调用 `agent_browser_request_user_help`。
5. 可见操作期间浮层会出现；按 Esc 立即停止，30 秒后自动恢复；同一时间只有一个会话驱动电脑。

---

## 八、配置说明

设置文件：`%LOCALAPPDATA%\dsh-plugin-arya-desktop\control\settings.json`（DSH 设置页与通用控制台共用）。主要键：

| 键 | 默认 | 说明 |
|---|---|---|
| `pixelTools` | `true` | 是否暴露截图/录屏/PDF 等捕获类工具；关闭后所有捕获调用被拒绝 |
| `headedDefault` | `false` | 桌面通道是否使用真实键鼠（`--headed`）；默认 UIA 无头，不抢鼠标 |
| `overlayDefault` | `true` | 离开浮层目标窗口就清除框选 |
| `driverLockEnabled` | `true` | 同一时间只允许一个会话驱动电脑 |
| `browserTools` | `core,debug,tabs` | 浏览器工具档位（80 个）；`all` 为 161 个 |
| `browserHeaded` | `false` | 浏览器通道是否显示窗口（显示时才有浮层） |
| `browserDownloadPath` | `~/Downloads/Arya Computer Use` | 托管下载目录；留空关闭 |
| `browserRememberSessions` | `true` | 浏览器会话持久化（与允许域名互斥） |
| `browserAllowedDomains` | 空 | 只允许访问的域名列表 |
| `progressOverlayEnabled` / `progressOverlayLocked` | `true` / `true` | 进度浮层与点击穿透锁定 |
| `stopShortcut` | 空 | 自定义停止快捷键（Esc 永远保留） |
| `liveViewEnabled` / `snapshotsEnabled` | `true` / `true` | 实时画面与步骤快照 |
| `pixelTools` 修改即时生效，其余通道级设置需重启对应 MCP 服务器（DSH 保存时自动重启该通道） |

更完整的字段与取值见 [docs/clients.md](docs/clients.md) 与 [docs/3.0.0.md](docs/3.0.0.md)。

---

## 九、本机控制台与接管浮层

- 控制台只在 `127.0.0.1` 上监听，带 Host / Origin 同源校验与每次进程启动的能力令牌；关闭 MCP 进程即失效。
- 浮层（胶囊 + 进度面板 + 窗口框选）与 DSH 里的是同一套 `windows-takeover.ps1` / `.cs`，所有客户端共用同一份 `activity.json` / `target.json`；同一台机器只有一个浮层宿主。
- 无头浏览器操作不画浮层，只走静默租约（驱动锁与 Esc 仍然生效），与 DSH 3.0.1 行为一致。

---

## 十、密码保险库

- 密码使用 Windows DPAPI（当前用户）加密保存在 `%LOCALAPPDATA%\dsh-plugin-arya-desktop\vault\vault.json`；模型可列出元数据、在站点匹配时填入，但**永远不会**拿到密码。
- `vault_request_login` 只收元数据；用户在安全密码卡里输入密码后，直接加密入库，工具只返回条目元数据。
- 每个保存的登录有自己的浏览器通道（`login-v-<id>`），不同账号的 Cookie 不混用。
- 设置允许的域名列表时「记住浏览器会话」暂停（引擎限制）。

---

## 十一、限制与安全说明

- **平台**：桌面通道是 Windows 专用（UIA）；浏览器通道可跨平台运行；本插件主要面向 Windows 使用。
- **Node**：要求 Node.js ≥ 22，本机需有 `node` 和 `npm`（首次会自动安装两个固定版本引擎）。
- **无 DSH 时**：DSH 专属的聊天内实时卡片、设置页、内置 Computer Use 让路、驱动锁等仍只在 DSH 宿主中提供；其他客户端使用本机控制台 + 浮层 + Esc 停止，工具与保险库功能完备。
- **凭据**：本插件不读取也不保存任何第三方 API Key；只在本机保存 DPAPI 加密的登录凭据。
- **审计与日志**：中继会把工具调用写入 `control/audit.jsonl`，不含密码或输入值。
- **授权**：安全密码卡、保险库路由、控制台路由都只接受回环地址 + 同源请求；跨域或外部来源一律拒绝。
- **能力边界**：模型能操作你的桌面与浏览器，请只在可信的会话中使用，并在浮层出现时注意屏幕；按 Esc 随时停止。

---

## 十二、开发与测试

```bash
npm install          # 安装固定版本引擎与开发依赖
npm run check        # 语法检查（node --check）
npm test             # 全量测试（Node test runner）
npm run verify:package   # 校验 npm 包文件与运行时路径齐全
```

- 源码目录：`mcp/`（中继、保险库、实时画面、通用宿主、通用浮层）、`scripts/`（Windows 助手与校验脚本）、`test/`（328 项测试）、`docs/`（设计文档）。
- 通用入口子命令：`desktop` / `browser` / `config` / `doctor` / `settings`。
- 问题反馈：<https://github.com/bjtintin1986/dsh-agentpilot-computer-use/issues>。

---

## 十三、更新日志

- **3.5.0**：全客户端移植（Agent Plugins 1.1.0 清单、Claude Code / Codex / Cursor / Grok / Gemini 清单、通用入口 `bin/arya-mcp.mjs`、通用宿主控制台、所有客户端可用的接管浮层与 Esc 停止），更名「启渊天工」。
- **3.4.0**：DSH 内置 Computer Use 启用时自动让路桌面通道。
- **3.3.0**：保险库只保存登录凭据；每账号独立浏览器通道。
- **3.2.x**：安全加固（回环路由能力令牌、站点校验、密码不回显）。
- **3.1.0**：实时观看、用户接管、带画面的批准提示。
- **3.0.x**：浏览器通道工具面全开、托管下载、设置页重建、浮层只在可见工作时出现。

完整历史见 [CHANGELOG.md](CHANGELOG.md)。

---

## 十四、许可

本项目三选一许可（triple-licensed），可任选其一使用、修改和分发：

1. **GNU General Public License v3.0 or later**（GPL-3.0-or-later）——见 [LICENSE-GPL-3.0](LICENSE-GPL-3.0)
2. **Apache License 2.0**——见 [LICENSE-APACHE-2.0](LICENSE-APACHE-2.0)
3. **MIT License**——见 [LICENSE-MIT](LICENSE-MIT)

- Copyright (c) 2026 KonnectSuite（原 `dsh-arya-computer-use`）
- Copyright (c) 2027 西装暴徒（修改版：全客户端移植与更名）

第三方声明见 [NOTICE.md](NOTICE.md)：
- 接管浮层设计改编自 `dsh-computer-use-win` 与 `windows-computer-use`（MIT，Yu-tao-Li / cgissing）；
- 桌面与浏览器引擎 `agent-desktop@1.4.1`、`agent-browser@0.45.1` 为 Vercel Labs 的 **Apache-2.0** 固定版本 npm 依赖，不内嵌源码；
- 原项目 `dsh-arya-computer-use` 为 KonnectSuite 的 MIT 许可代码，其版权与许可声明已完整保留。

SPDX-License-Identifier: GPL-3.0-or-later OR Apache-2.0 OR MIT

---

## 十五、免责声明

本软件按「现状」提供，不附带任何明示或默示的担保，包括但不限于适销性、特定用途适用性和非侵权性。使用本插件让 AI 操作你的电脑和浏览器所产生的任何后果由使用者自行承担；请勿在未经授权的系统上使用，并注意在使用过程中随时按 Esc 停止。详细条款以 [LICENSE](LICENSE) 及三份许可证原文为准。
