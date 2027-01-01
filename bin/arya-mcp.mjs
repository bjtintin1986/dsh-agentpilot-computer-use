#!/usr/bin/env node
// Universal entry point for every MCP client (Capy, Claude Code, Codex, Cursor,
// Grok, Gemini CLI, Windsurf, Cline, ...). It starts the plugin's own policy
// relay — the same relay the DSH host runs — with the universal host switched
// on (mcp/universal-host.mjs), so the browser lane serves the secure password
// card, the live view and the help/approval prompts itself.
//
//   node bin/arya-mcp.mjs desktop     stdio MCP server: agent-desktop lane
//   node bin/arya-mcp.mjs browser     stdio MCP server: agent-browser lane + vault
//   node bin/arya-mcp.mjs config      print an mcpServers JSON with absolute paths
//   node bin/arya-mcp.mjs doctor      print a readiness report (JSON)
//   node bin/arya-mcp.mjs settings    print the settings file path and console URL
//
// DSH / AryaCode never uses this file: its bundle patch runs mcp/policy-relay.mjs
// directly, so the DSH host path (settings page, overlay, takeover) is unchanged.
//
// On first run the two pinned engines (agent-desktop, agent-browser) are not yet
// in node_modules; the launcher installs them once (npm install --omit=dev) into
// the plugin folder. Diagnostics go to stderr — stdout belongs to MCP.

import { spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const RELAY = join(ROOT, 'mcp', 'policy-relay.mjs');
const DEPENDENCIES = ['agent-desktop', 'agent-browser'];

function controlDir() {
  const local = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
  return join(local, 'dsh-plugin-arya-desktop', 'control');
}

function log(message) {
  try { process.stderr.write(`[arya-computer-use] ${message}\n`); } catch { /* stderr closed */ }
}

function sleepSync(ms) {
  try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch { /* no Atomics */ }
}

function depsReady() {
  return DEPENDENCIES.every((name) => existsSync(join(ROOT, 'node_modules', name, 'package.json')));
}

function npmCommand() {
  const beside = join(dirname(process.execPath), process.platform === 'win32' ? 'npm.cmd' : 'npm');
  return existsSync(beside) ? beside : (process.platform === 'win32' ? 'npm.cmd' : 'npm');
}

function ensureDeps() {
  if (depsReady()) return true;
  if (process.env.ARYA_SKIP_INSTALL === '1') return false;
  const control = controlDir();
  try { mkdirSync(control, { recursive: true }); } catch { /* best effort */ }
  const lock = join(control, 'deps-install.lock');
  let fd = null;
  const until = Date.now() + 180000;
  while (true) {
    if (depsReady()) return true;
    try { fd = openSync(lock, 'wx'); break; }
    catch (error) {
      if (error?.code !== 'EEXIST') return false;
      // Another lane (desktop/browser started together) is installing: wait.
      let age = 0;
      try { age = Date.now() - Number(readFileSync(lock, 'utf8')) || 0; } catch { /* lock raced */ }
      if (Date.now() >= until) return false;
      if (age > 10 * 60 * 1000) { try { unlinkSync(lock); } catch { /* raced */ } continue; }
      sleepSync(500);
    }
  }
  try {
    log('first run: installing the pinned engines (agent-desktop, agent-browser) into the plugin folder…');
    const npmArgs = ['install', '--omit=dev', '--no-audit', '--no-fund'];
    const npm = npmCommand();
    // One quoted command line through the platform shell: on Windows an
    // npm.cmd path such as C:\Program Files\nodejs\npm.cmd has a space, and
    // passing it as a bare argv entry (shell:true) fails with "'C:\Program'
    // is not recognized"; passing argv alongside shell:true is deprecated too.
    const line = [npm, ...npmArgs].map((part) => `"${part}"`).join(' ');
    const result = spawnSync(line, [], {
      cwd: ROOT, env: { ...process.env, npm_config_loglevel: 'error' }, shell: true,
      stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', windowsHide: true,
      timeout: 10 * 60 * 1000, maxBuffer: 8 * 1024 * 1024,
    });
    if (result.error || result.status !== 0) {
      const tail = String(result.stderr || result.stdout || result.error?.message || '').trim().split(/\r?\n/).slice(-8).join('\n');
      log('dependency install failed: ' + (tail || 'npm install exited non-zero'));
      return depsReady();
    }
    if (!depsReady()) log('dependency install finished but the engines are still missing; check the plugin folder permissions.');
    return depsReady();
  } finally {
    try { closeSync(fd); } catch { /* closed */ }
    try { unlinkSync(lock); } catch { /* gone */ }
  }
}

function runLane(lane) {
  ensureDeps();
  const child = spawn(process.execPath, [RELAY, lane], {
    stdio: 'inherit',
    cwd: ROOT,
    windowsHide: true,
    env: { ...process.env, ARYA_UNIVERSAL_HOST: '1' },
  });
  child.on('error', (error) => { log(`could not start the ${lane} relay: ${error.message}`); process.exit(1); });
  child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, () => { try { child.kill(signal); } catch { /* gone */ } });
  }
}

function mcpConfig() {
  // Absolute paths for both the interpreter (this very node) and the entry
  // point: a client whose PATH lacks node still starts the servers.
  const node = process.execPath;
  process.stdout.write(JSON.stringify({
    mcpServers: {
      'arya-desktop': { command: node, args: [join(ROOT, 'bin', 'arya-mcp.mjs'), 'desktop'] },
      'arya-browser': { command: node, args: [join(ROOT, 'bin', 'arya-mcp.mjs'), 'browser'] },
    },
  }, null, 2) + '\n');
}

async function doctor() {
  const report = {
    pluginRoot: ROOT,
    node: process.version,
    platform: process.platform,
    dependencies: Object.fromEntries(DEPENDENCIES.map((name) => {
      try { return [name, JSON.parse(readFileSync(join(ROOT, 'node_modules', name, 'package.json'), 'utf8')).version]; }
      catch { return [name, null]; }
    })),
    controlDir: controlDir(),
    settings: join(controlDir(), 'settings.json'),
    mcpConfig: join(ROOT, 'mcp.json'),
  };
  try {
    const { desktopNativeBin, nativeBin } = await import('../mcp/policy-relay.mjs');
    const desktop = desktopNativeBin();
    const browser = await nativeBin();
    report.engines = { desktop: desktop?.bin ?? null, desktopMode: desktop?.mode ?? 'missing', browser: browser?.bin ?? null, browserMode: browser?.mode ?? 'missing' };
  } catch (error) {
    report.engines = { error: String(error?.message ?? error) };
  }
  try {
    const host = JSON.parse(readFileSync(join(controlDir(), 'universal-host.json'), 'utf8'));
    report.console = host.url;
  } catch { report.console = null; }
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}

function settingsInfo() {
  const file = join(controlDir(), 'settings.json');
  let consoleUrl = null;
  try { consoleUrl = JSON.parse(readFileSync(join(controlDir(), 'universal-host.json'), 'utf8')).url; } catch { /* not running */ }
  process.stdout.write(JSON.stringify({ settings: file, console: consoleUrl }, null, 2) + '\n');
}

function usage() {
  process.stdout.write([
    'arya-computer-use (universal MCP entry point)',
    '',
    '  node bin/arya-mcp.mjs desktop     stdio MCP server: agent-desktop lane',
    '  node bin/arya-mcp.mjs browser     stdio MCP server: agent-browser lane + vault',
    '  node bin/arya-mcp.mjs config      print mcpServers JSON with absolute paths',
    '  node bin/arya-mcp.mjs doctor      print a readiness report',
    '  node bin/arya-mcp.mjs settings    print the settings file path and console URL',
    '',
  ].join('\n'));
}

const command = (process.argv[2] || 'desktop').toLowerCase();
if (command === 'desktop' || command === 'browser') runLane(command);
else if (command === 'config' || command === 'mcp-config') mcpConfig();
else if (command === 'doctor') void doctor();
else if (command === 'settings') settingsInfo();
else if (command === 'help' || command === '--help' || command === '-h') usage();
else { usage(); process.exit(1); }
