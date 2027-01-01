// Universal host for every MCP client that is not DSH / AryaCode.
//
// The DSH host (index.js) answers the two host-answered browser-lane tools
// (`vault_request_login` and `agent_browser_request_user_help` /
// `agent_browser_request_approval`) inside its own UI and serves the live view
// and the secure password card on its loopback web server. In every other
// client (Capy, Claude Code, Codex, Cursor, Grok, Gemini CLI, ...) only the
// MCP server runs, so this module stands in for that host:
//
//   - one loopback HTTP server per browser-lane relay process (ephemeral port,
//     127.0.0.1 only, same-origin guarded) serving
//       /plugins/arya/secure/*   the secure password card (secure-login.mjs)
//       /plugins/arya/live/*     the live browser view and the help / approval
//                                prompt pages (live-hub.mjs)
//       /plugins/arya/universal/ the console page, capability bootstrap,
//                                settings editor and health facts
//   - handleToolCall(name, args) answers the three host-answered tools in
//     process for the relay (no engine knows them);
//   - when a prompt is waiting and nobody has the console open, the console
//     URL is opened once in the person's default browser (ARYA_UNIVERSAL_NO_BROWSER=1
//     turns that off; the URL is always printed on stderr and written to
//     control/universal-host.json).
//
// Secrets stay where they were: the capability token is only handed to the
// same-origin console page, the password goes straight from the card to the
// DPAPI vault, and no tool result carries it.

import { createServer } from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { platform } from 'node:os';
import { createSecureLogin, SECURE_PREFIX, REQUEST_TOOL_NAME } from './secure-login.mjs';
import { createLiveHub, LIVE_PREFIX, HELP_TOOL_NAME, APPROVAL_TOOL_NAME, sameOriginRequest } from './live-hub.mjs';
import { readJsonFile, DEFAULT_SETTINGS, normalizeSettings } from './settings.mjs';
import { readJsonBody } from './vault-http.mjs';
import { vaultFilePath } from './vault.mjs';

export const UNIVERSAL_PREFIX = '/plugins/arya/universal';

const CONSOLE_FILE = new URL('./universal-console.html', import.meta.url);
const SETTINGS_FILE = new URL('./universal-settings.html', import.meta.url);

const HOST_TOOL_NAMES = new Set([REQUEST_TOOL_NAME, HELP_TOOL_NAME, APPROVAL_TOOL_NAME]);

function json(res, code, body) {
  try {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Resource-Policy': 'same-origin',
    });
    res.end(JSON.stringify(body));
  } catch { /* client gone */ }
}

function html(res, code, body) {
  try {
    res.writeHead(code, {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; frame-src 'self'; base-uri 'none'; form-action 'none'",
    });
    res.end(body);
  } catch { /* client gone */ }
}

function readHtml(file) {
  try { return readFileSync(file, 'utf8'); } catch { return '<!doctype html><meta charset="utf-8"><p>Page missing.</p>'; }
}

function pluginVersion() {
  try { return JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version ?? '0.0.0'; }
  catch { return '0.0.0'; }
}

function settingsFileFor(controlDir) { return join(controlDir, 'settings.json'); }

function readSettings(controlDir) {
  const file = settingsFileFor(controlDir);
  if (!existsSync(file)) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = readJsonFile(file);
    return { ...DEFAULT_SETTINGS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function writeSettings(controlDir, next) {
  const normalized = normalizeSettings(next);
  mkdirSync(controlDir, { recursive: true });
  const file = settingsFileFor(controlDir);
  const tmp = file + '.tmp-' + process.pid;
  writeFileSync(tmp, JSON.stringify(normalized, null, 2));
  renameSync(tmp, file);
  return normalized;
}

export function openInBrowser(url) {
  if (process.env.ARYA_UNIVERSAL_NO_BROWSER === '1') return false;
  try {
    const os = platform();
    let command, args;
    if (os === 'win32') { command = 'cmd.exe'; args = ['/c', 'start', '', url]; }
    else if (os === 'darwin') { command = 'open'; args = [url]; }
    else { command = 'xdg-open'; args = [url]; }
    const child = spawn(command, args, { stdio: 'ignore', windowsHide: true });
    child.on('error', () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}

export function createUniversalHost(options = {}) {
  const controlDir = options.controlDir;
  const version = options.version ?? pluginVersion();
  const log = typeof options.log === 'function' ? options.log : (message) => { try { process.stderr.write(`[arya-computer-use] ${message}\n`); } catch { /* stderr closed */ } };
  const getSettings = () => readSettings(controlDir);

  const secureLogin = createSecureLogin({
    controlDir, file: vaultFilePath(), getSettings: () => getSettings(), version,
    readLaneUrl: async () => null,
    log: (message) => log('secure: ' + message),
  });

  const hubCli = (args, timeoutMs) => {
    const settings = getSettings();
    const session = String(settings.browserSession ?? '').trim();
    const flags = [];
    if (session && session !== 'default') flags.push('--session', session);
    const namespace = String(settings.browserNamespace ?? '').trim();
    if (namespace) flags.push('--namespace', namespace);
    const laneName = session || 'default';
    try { options.ensureLaneProfile?.(settings, laneName); } catch { /* Chrome creates the folder */ }
    const env = { ...options.browserEnv?.(settings, process.env, laneName), AGENT_BROWSER_STREAM_MAX_WIDTH: '1280', AGENT_BROWSER_STREAM_QUALITY: '60' };
    return options.runAgentBrowser([...flags, ...args], { env, timeoutMs: timeoutMs ?? 20000 });
  };

  const desktopCapture = (file) => {
    try {
      const esc = String(file).replace(/'/g, "''");
      const script = "Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.SystemInformation]::VirtualScreen; $bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height; $g=[System.Drawing.Graphics]::FromImage($bmp); try { $g.CopyFromScreen($b.Left,$b.Top,0,0,$bmp.Size) } finally { $g.Dispose() }; $bmp.Save('" + esc + "',[System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()";
      execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { timeout: 9000, windowsHide: true, stdio: 'ignore' });
      return existsSync(file);
    } catch { return false; }
  };

  const liveHub = createLiveHub({
    controlDir, getSettings: () => getSettings(), cli: hubCli, desktopCapture, version,
    log: (message) => log('live: ' + message),
  });

  let server = null;
  let port = null;
  let closed = false;

  async function handleUniversal(req, res, url) {
    const pathname = url.pathname;
    const sub = pathname.slice(UNIVERSAL_PREFIX.length) || '/';
    const method = String(req.method ?? 'GET').toUpperCase();
    const guard = sameOriginRequest(req);
    if (!guard.ok) return json(res, 403, { ok: false, error: guard.error });

    if (method === 'GET' && (sub === '/' || sub === '/index.html')) {
      return html(res, 200, readHtml(CONSOLE_FILE));
    }
    if (method === 'GET' && sub === '/capability') {
      // The console page is the only same-origin reader; the tokens stay the
      // same app-session capability tokens the DSH routes hand their renderer.
      return json(res, 200, { ok: true, token: secureLogin.capabilityToken(), liveToken: liveHub.capabilityToken(), port, version });
    }
    if (method === 'GET' && sub === '/health') {
      const facts = (name) => { try { return readJsonFile(join(controlDir, name)); } catch { return null; } };
      return json(res, 200, {
        ok: true, version, port, controlDir,
        settings: getSettings(),
        lanes: { desktop: facts('info-desktop.json'), browser: facts('info-browser.json') },
        vault: vaultFilePath(),
      });
    }
    if (sub === '/settings') {
      if (method === 'GET' || method === 'HEAD') return html(res, 200, readHtml(SETTINGS_FILE));
      return json(res, 405, { ok: false, error: 'method_not_allowed' });
    }
    if (sub === '/settings.json') {
      if (method === 'GET' || method === 'HEAD') return json(res, 200, { ok: true, settings: getSettings(), path: settingsFileFor(controlDir) });
      if (method === 'POST') {
        return readJsonBody(req, 64 * 1024).then((body) => {
          const next = body && typeof body === 'object' && body.settings && typeof body.settings === 'object' ? body.settings : body;
          if (!next || typeof next !== 'object' || Array.isArray(next)) return json(res, 400, { ok: false, error: 'bad_settings' });
          try { return json(res, 200, { ok: true, settings: writeSettings(controlDir, next) }); }
          catch (error) { return json(res, 400, { ok: false, error: 'invalid_settings', message: String(error?.message ?? error).slice(0, 300) }); }
        }).catch(() => json(res, 400, { ok: false, error: 'bad_json' }));
      }
      return json(res, 405, { ok: false, error: 'method_not_allowed' });
    }
    return json(res, 404, { ok: false, error: 'not_found' });
  }

  function route(req, res) {
    try {
      const guard = sameOriginRequest(req);
      if (!guard.ok) return json(res, 403, { ok: false, error: guard.error });
      const url = new URL(String(req.url ?? '/'), `http://127.0.0.1:${port ?? 80}`);
      if (url.pathname.startsWith(SECURE_PREFIX)) return secureLogin.handler(req, res);
      if (url.pathname.startsWith(LIVE_PREFIX)) return liveHub.handler(req, res);
      if (url.pathname.startsWith(UNIVERSAL_PREFIX)) return handleUniversal(req, res, url);
      if (url.pathname === '/' || url.pathname === '/index.html') {
        res.writeHead(302, { Location: UNIVERSAL_PREFIX + '/' });
        return res.end();
      }
      return json(res, 404, { ok: false, error: 'not_found' });
    } catch (error) {
      return json(res, 500, { ok: false, error: 'internal_error', message: String(error?.message ?? error).slice(0, 200) });
    }
  }

  async function start() {
    server = createServer(route);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => resolve());
    });
    port = server.address().port;
    const url = `http://127.0.0.1:${port}${UNIVERSAL_PREFIX}/`;
    try {
      mkdirSync(controlDir, { recursive: true });
      writeFileSync(join(controlDir, 'universal-host.json'), JSON.stringify({ port, url, pid: process.pid, at: new Date().toISOString() }, null, 2));
    } catch { /* best effort */ }
    log(`browser lane host (any MCP client): ${url}`);
    startPromptWatch(url);
    return { port, url };
  }

  // Open the console once in the default browser when a prompt appears and the
  // person may not have it open. Never more than once per request id.
  let lastPromptKey = '';
  let lastPromptAt = 0;
  let promptTimer = null;
  function startPromptWatch(url) {
    promptTimer = setInterval(() => {
      if (closed) return;
      try {
        const secure = secureLogin.state?.pending ?? null;
        const prompt = liveHub.state?.prompt ?? null;
        const key = secure ? `s:${secure.id}` : prompt ? `p:${prompt.id}` : '';
        if (!key || key === lastPromptKey) return;
        lastPromptKey = key;
        lastPromptAt = Date.now();
        openInBrowser(url);
      } catch { /* watch is best effort */ }
    }, 500);
    promptTimer.unref?.();
  }

  // Answer a host-answered tool call in process. Returns an MCP result, or
  // null when the name is not one of ours.
  async function handleToolCall(name, args = {}, meta = {}) {
    if (!HOST_TOOL_NAMES.has(name)) return null;
    const exec = {
      name, arguments: args,
      sessionId: meta.session ?? 'universal',
      callId: meta.callId ?? null,
    };
    if (name === REQUEST_TOOL_NAME) {
      const result = await secureLogin.handleToolCall(exec);
      return toMcpResult(result);
    }
    const result = name === APPROVAL_TOOL_NAME ? await liveHub.handleApprovalCall(exec) : await liveHub.handleHelpCall(exec);
    return toMcpResult(result);
  }

  function close() {
    if (closed) return;
    closed = true;
    if (promptTimer) clearInterval(promptTimer);
    try { secureLogin.close(); } catch { /* closed */ }
    try { liveHub.close(); } catch { /* closed */ }
    try { server?.close(); } catch { /* closed */ }
  }

  return {
    start, close, handleToolCall, clearPromptWatch: () => { lastPromptKey = ''; },
    get port() { return port; },
    get url() { return port ? `http://127.0.0.1:${port}${UNIVERSAL_PREFIX}/` : null; },
    secureLogin, liveHub,
    _hooks: { lastPromptAt: () => lastPromptAt },
  };
}

function toMcpResult(dsh) {
  const content = Array.isArray(dsh?.content) ? dsh.content
    : [{ type: 'text', text: JSON.stringify({ ok: false, error: 'empty_result' }) }];
  return dsh?.isError === true ? { content, isError: true } : { content, isError: false };
}
