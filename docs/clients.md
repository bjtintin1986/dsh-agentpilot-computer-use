# 所有客户端安装指南（Arya Computer Use 3.5.0）

同一个插件包现在既是 DSH / AryaCode 插件，也是标准的 **Agent Plugins 1.1.0** 插件包，
并且自带一个通用的 MCP 入口 `bin/arya-mcp.mjs`，所以 Capy、Claude Code、Codex、
Cursor、Grok、Gemini CLI、Windsurf、Cline 等任何支持 stdio MCP 的客户端都能用。

## 包里有什么

| 文件 | 给谁用 |
| --- | --- |
| `plugin.json` + `mcp.json` | Agent Plugins 1.1.0 标准清单（Capy 首选；其他支持该标准的客户端直接读取） |
| `.claude-plugin/plugin.json` + `.mcp.json` | Claude Code 插件布局（Capy 也认这种第三方清单） |
| `.codex-plugin/plugin.json`、`.cursor-plugin/plugin.json`、`.grok-plugin/plugin.json` | Codex / Cursor / Grok 的插件清单 |
| `gemini-extension.json` + `GEMINI.md` | Gemini CLI 扩展 |
| `skills/arya-desktop/SKILL.md` | 所有客户端的技能说明（先读再用） |
| `bin/arya-mcp.mjs` | 通用 MCP 入口：`desktop` / `browser` 两个通道，以及 `config` / `doctor` / `settings` 子命令 |
| `index.js` + `client.js` + `cordis.patch.yml` | DSH / AryaCode 宿主插件（原样保留，功能不变） |

两个 MCP 服务器：

- `arya-desktop` → `node <插件目录>/bin/arya-mcp.mjs desktop`
- `arya-browser` → `node <插件目录>/bin/arya-mcp.mjs browser`

首次启动会自动把固定版本的引擎（`agent-desktop@1.4.1`、`agent-browser@0.45.1`）
安装到插件目录的 `node_modules`（需要本机有 `node` ≥ 22 和 `npm`）。也可以提前手动执行：

```bash
cd <插件目录> && npm install --omit=dev
```

## Capy

**方式一：从 GitHub 安装（推荐）**

在 Settings → MCP & plugins → **Add your own** → **GitHub repository** 填入仓库地址，
或在会话里让 Capy 安装：

```text
https://capy.ai/settings/mcp?github=https://github.com/<owner>/<repo>
```

Capy 会读取根目录的 `plugin.json`（Agent Plugins 布局）和 `mcp.json`，自动注册
`arya-desktop` / `arya-browser` 两个 stdio MCP 服务器，并挂上
`skills/arya-desktop/SKILL.md` 技能。无需 API Key，无需 OAuth。

**方式二：手动添加两个 stdio 服务器**

```bash
node <插件目录>/bin/arya-mcp.mjs config
```

把输出的 `mcpServers` JSON 粘贴到 Capy 的「Add server → Advanced → Import from Claude Code or Codex」。

> 注意：Capy 云端机器上的 stdio 服务器运行在云端机器上；要控制你自己的 Windows 桌面，
> 请在该电脑配对的设备线程里使用（或在设备上把控制台页面暴露给浏览器）。

**Capy 上还多了啥**：浏览器通道的实时画面、需要你帮忙/确认的提示、以及安全密码卡，
在没有 DSH 宿主时会由浏览器通道自动开一个本机控制台
`http://127.0.0.1:<端口>/plugins/arya/universal/`，提示出现时会自动用默认浏览器打开
（`ARYA_UNIVERSAL_NO_BROWSER=1` 可以关掉自动打开，地址也会写到 stderr 和
`%LOCALAPPDATA%\dsh-plugin-arya-desktop\control\universal-host.json`）。设置页在同一个
控制台的 `/plugins/arya/universal/settings`。

## Claude Code

```bash
claude --plugin-dir <插件目录>
# 或把插件目录放进本地插件市场 / 直接安装：
# claude plugin marketplace add <插件目录>
```

Claude Code 读取 `.claude-plugin/plugin.json` 和 `.mcp.json`，自动得到两个 MCP 服务器和技能。

## Codex / Cursor / Grok

- 插件目录里有对应的 `.codex-plugin/`、`.cursor-plugin/`、`.grok-plugin/` 清单；
  在客户端里添加本目录为插件即可。
- 如果客户端只支持手动 MCP 配置，用 `node bin/arya-mcp.mjs config` 输出 JSON 填进去；
  Cursor 的项目配置写进 `.cursor/mcp.json`，Codex 写进 `config.toml` 的 `[mcp_servers]`。

## Gemini CLI

```bash
gemini extensions install <插件目录>
```

扩展清单 `gemini-extension.json` 已经声明两个 MCP 服务器（用 `${extensionPath}` 定位），
`GEMINI.md` 提供使用须知和技能入口。

## Windsurf / Cline / Continue / VS Code Copilot / Cherry Studio 等

所有支持 stdio MCP 的客户端都通用：

```json
{
  "mcpServers": {
    "arya-desktop": { "command": "node", "args": ["<插件目录>/bin/arya-mcp.mjs", "desktop"] },
    "arya-browser": { "command": "node", "args": ["<插件目录>/bin/arya-mcp.mjs", "browser"] }
  }
}
```

VS Code 的 `mcp.json` 用 `"servers"` 而不是 `"mcpServers"`，命令和参数相同。

## ZCode

- 用户级配置：`~/.zcode/cli/config.json`，MCP 服务器放在 `mcp.servers` 下：

```json
{
  "mcp": {
    "servers": {
      "arya-desktop": { "command": "node", "args": ["<插件目录>/bin/arya-mcp.mjs", "desktop"] },
      "arya-browser": { "command": "node", "args": ["<插件目录>/bin/arya-mcp.mjs", "browser"] }
    }
  }
}
```

- CLI 自带的 `/mcp list|status|connect|disconnect` 可以查看连接状态。

## WorkBuddy

- 用户级配置：`~/.workbuddy/mcp.json`，标准 `mcpServers` 格式（与 Claude 相同）。
- 也可以在 WorkBuddy 的 MCP 设置里用 JSON 粘贴导入。

## Loomy

- 用户级配置：`~/.pi/agent/mcp.json`（Loomy 内置 pi agent 的 `agentDir`），标准 `mcpServers` 格式。
- 自检可以用 Loomy 自带的 pi CLI：`mcp list --json`。

## Qoder CN

- IDE：`~/.qoder-cn/mcp.json`，标准 `mcpServers` 格式。
- Qoder CLI：`~/.qoder-cn/settings.json` 的 `mcpServers` 字段。
- 修改后重启 Qoder，MCP 服务器在启动时拉起。

## 商汤小浣熊（RaccoonOffice / box-agent）

- 用户级配置：`~/.box-agent/config/mcp.json`，字段为 `mcpServers`。
- 该文件由 box-agent 运行时读取；写入后重启小浣熊生效。

## 计算服务（SCNet 客户端）

- 运行时配置目录：`%APPDATA%\scnet-client\agent\mcp.json`（标准 `mcpServers`）。
- 内置 pi 运行时默认也读取 `~/.pi/agent/mcp.json`；两处都写可以覆盖两种入口。
- 使用 pi 的 `mcp list --json` 可以自检。

## TeleAgent

- TeleAgent 不读取本地 MCP 配置文件，需要在「自定义连接器」界面粘贴 `mcpServers` JSON（内容就是 `node bin/arya-mcp.mjs config` 的输出）。
- 导入后由 TeleAgent 账号侧保存并连接。

## 自检

```bash
node bin/arya-mcp.mjs doctor     # 节点版本、依赖、引擎二进制、控制台地址
node bin/arya-mcp.mjs settings   # 设置文件和当前控制台地址
node bin/arya-mcp.mjs config     # 带绝对路径的 mcpServers JSON
```

## 设置（所有客户端通用）

设置保存在 `%LOCALAPPDATA%\dsh-plugin-arya-desktop\control\settings.json`（Windows），
DSH 设置页与通用控制台的 `/plugins/arya/universal/settings` 编辑的是同一份文件。
保存后重启对应 MCP 服务器（或客户端会话）生效；`pixelTools` 下一次调用即生效。

## 权限与安全

- 密码只存在浏览器通道进程内存里（DPAPI 解密 → 填充），任何工具结果、日志、审计行都不带密码。
- `vault_request_login` 只收元数据，密码由人在安全密码卡里输入。
- 本机控制台只监听 `127.0.0.1`，带 Host/Origin 同源校验和每次进程启动的能力令牌。

## 接管浮层与 Esc 停止（所有客户端都有）

3.5.0 把 DSH 的接管浮层也接进了通用入口（`mcp/universal-overlay.mjs` + `mcp/takeover.mjs` + `scripts/windows-takeover.*`）：

- 每次**可见的**电脑操作（所有桌面调用；浏览器调用只在显示窗口时——开了**真实鼠标和键盘**、通过 CDP 连接自己的浏览器，或设置了 `AGENT_BROWSER_HEADED`）都会在屏幕顶部显示「Arya is controlling your computer · Esc Stop」胶囊，右上角进度面板按步骤列出动作，并框出被驱动的窗口。
- 无头浏览器调用（默认）只走静默租约：不画任何东西，但驱动锁和 Esc 停止照旧。
- **不抢鼠标、不抢前台**：浮层窗口都是 `ShowWithoutActivation` + `WS_EX_NOACTIVATE`，进度面板默认锁定（`WS_EX_TRANSPARENT` 点击穿透）；桌面通道默认是 UIA 后台辅助功能模式（`headedDefault: false`），不移动系统鼠标、不发送物理键鼠。前台被别的程序占着时桌面工具照常工作。
- 按 **Esc**（或设置里的自定义停止键）会中止正在运行的调用并返回 `COMPUTER_USE_STOPPED_BY_USER`，之后 30 秒内的新调用也会被拒绝，直到下一次操作（空闲后自动恢复）。

DSH 宿主里这些由 DSH 自己拉起、界面上与聊天里的接管卡片联动；两边用的是同一份 `settings.json`、`activity.json`、`target.json`，同一台机器上只会有一个浮层宿主进程。
