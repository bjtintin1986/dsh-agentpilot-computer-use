// 3.5.0 — the plugin is also a portable Agent Plugins 1.1.0 package and every
// MCP client can run it through bin/arya-mcp.mjs, with a universal host that
// answers the host-answered browser tools in process when DSH is not there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPolicyRelay } from '../mcp/policy-relay.mjs';
import { createUniversalHost } from '../mcp/universal-host.mjs';
import { HELP_TOOL_NAME, APPROVAL_TOOL_NAME } from '../mcp/live-hub.mjs';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const read = (file) => readFileSync(join(ROOT, file), 'utf8');
const json = (file) => JSON.parse(read(file));

test('3.5.0 portable manifests: Agent Plugins root layout plus third-party client layouts', () => {
  const pkg = json('package.json');
  assert.equal(pkg.version, '3.5.0');

  const manifest = json('plugin.json');
  assert.equal(manifest.$schema, 'https://agent-plugins.org/schemas/1.1.0/plugin.schema.json');
  assert.equal(manifest.name, 'tiangong-computer-use');
  assert.equal(manifest.version, pkg.version);
  assert.ok(manifest.description.length > 20);
  assert.ok(manifest.extensions['ai.capy'].displayName);
  assert.equal(manifest.extensions['ai.capy'].icon, './icon.svg');
  assert.ok(existsSync(join(ROOT, 'icon.svg')));

  const mcp = json('mcp.json');
  assert.equal(mcp.$schema, 'https://agent-plugins.org/schemas/1.1.0/mcp.schema.json');
  for (const name of ['arya-desktop', 'arya-browser']) {
    const server = mcp.mcpServers[name];
    assert.equal(server.type, 'stdio');
    assert.equal(server.command, 'node');
    assert.deepEqual(server.args, ['${PLUGIN_ROOT}/bin/arya-mcp.mjs', name.slice(5)]);
    assert.ok(existsSync(join(ROOT, 'bin', 'arya-mcp.mjs')));
  }
  for (const file of ['.mcp.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json', '.grok-plugin/plugin.json', 'gemini-extension.json', 'GEMINI.md']) {
    assert.ok(existsSync(join(ROOT, file)), file + ' exists');
  }
  const claude = json('.mcp.json');
  assert.equal(claude.mcpServers['arya-desktop'].args[0], '${CLAUDE_PLUGIN_ROOT}/bin/arya-mcp.mjs');
  const gemini = json('gemini-extension.json');
  assert.equal(gemini.mcpServers['arya-browser'].args[0], '${extensionPath}/bin/arya-mcp.mjs');

  // Capy rejects a skill description over 1,024 characters; keep it inside the limit.
  const skill = read('skills/arya-desktop/SKILL.md');
  const front = skill.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(front, 'skill frontmatter');
  const description = front[1].match(/description:\s*"([\s\S]*?)"/);
  assert.ok(description, 'skill description');
  assert.ok(description[1].length <= 1024, `skill description is ${description[1].length} chars`);
  assert.match(skill.match(/name:\s*(\S+)/)?.[1] ?? '', /^[a-z0-9-]+$/);
});

test('3.5.0 universal host serves the console, capability, health and settings routes on loopback', async () => {
  process.env.ARYA_UNIVERSAL_NO_BROWSER = '1';
  const controlDir = mkdtempSync(join(tmpdir(), 'arya-universal-'));
  const host = createUniversalHost({
    controlDir,
    ensureLaneProfile: () => {},
    browserEnv: () => ({}),
    runAgentBrowser: () => ({ ok: false, json: null }),
  });
  try {
    const { port, url } = await host.start();
    assert.ok(port > 0);
    assert.ok(url.startsWith('http://127.0.0.1:'));

    const health = await (await fetch(`http://127.0.0.1:${port}/plugins/arya/universal/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.port, port);
    assert.equal(health.settings.pixelTools, true);

    const cap = await (await fetch(`http://127.0.0.1:${port}/plugins/arya/universal/capability`)).json();
    assert.equal(cap.ok, true);
    assert.ok(cap.token.length > 20);
    assert.ok(cap.liveToken.length > 20);

    const page = await fetch(`http://127.0.0.1:${port}/plugins/arya/universal/`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.ok(html.includes('启渊天工'));
    assert.ok(html.includes('/plugins/arya/live/panel'));

    const settingsPage = await fetch(`http://127.0.0.1:${port}/plugins/arya/universal/settings`);
    assert.equal(settingsPage.status, 200);
    assert.ok((await settingsPage.text()).includes('设置'));

    const current = await (await fetch(`http://127.0.0.1:${port}/plugins/arya/universal/settings.json`)).json();
    assert.equal(current.ok, true);
    assert.equal(current.settings.browserTools, 'core,debug,tabs');

    const saved = await (await fetch(`http://127.0.0.1:${port}/plugins/arya/universal/settings.json`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...current.settings, pixelTools: false, browserHeaded: true }),
    })).json();
    assert.equal(saved.ok, true);
    assert.equal(saved.settings.pixelTools, false);
    assert.equal(saved.settings.browserHeaded, true);
    const reloaded = JSON.parse(readFileSync(join(controlDir, 'settings.json'), 'utf8'));
    assert.equal(reloaded.pixelTools, false);

    // Same-origin guard: a foreign Origin is refused before any route runs.
    const foreign = await fetch(`http://127.0.0.1:${port}/plugins/arya/universal/health`, { headers: { Origin: 'https://evil.example' } });
    assert.equal(foreign.status, 403);
  } finally {
    host.close();
    try { rmSync(controlDir, { recursive: true, force: true }); } catch { /* temp */ }
  }
});

test('3.5.0 universal relay answers host tools in process and never forwards them to the engine', async () => {
  const sent = [];
  const out = [];
  const relay = createPolicyRelay({
    lane: 'browser',
    vault: true,
    vaultOptions: { getSettings: () => ({}) },
    child: { stdin: { write(line) { sent.push(JSON.parse(line)); }, end() {} } },
    hostTool: async (name, args) => {
      assert.ok([HELP_TOOL_NAME, APPROVAL_TOOL_NAME, 'vault_request_login'].includes(name));
      return { content: [{ type: 'text', text: 'host answered ' + name }], isError: false };
    },
    write: (line) => out.push(JSON.parse(line)),
  });
  relay.onHostData(JSON.stringify({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'vault_request_login', arguments: { site: 'example.com', reason: 'sign in' } } }) + '\n');
  relay.onHostData(JSON.stringify({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: APPROVAL_TOOL_NAME, arguments: { action: 'Pay invoice' } } }) + '\n');
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(sent.length, 0, 'nothing reached the engine');
  const answers = out.filter((msg) => msg.id === 7 || msg.id === 8);
  assert.equal(answers.length, 2);
  assert.ok(answers[0].result.content[0].text.startsWith('host answered'));
});

test('3.5.0 activity tracker publishes a visible lease for desktop calls and a quiet one for headless browser calls', async () => {
  const { createActivityTracker } = await import('../mcp/universal-overlay.mjs');
  const controlDir = mkdtempSync(join(tmpdir(), 'arya-activity-'));
  try {
    const desktop = createActivityTracker({ controlDir, lane: 'desktop', getSettings: () => ({}) });
    desktop.begin({ id: 1, name: 'desktop_wait', args: { ms: 10 } });
    await new Promise((r) => setTimeout(r, 20));
    let doc = JSON.parse(readFileSync(join(controlDir, 'activity.json'), 'utf8'));
    assert.equal(doc.active, true);
    assert.equal(doc.pending, 1);
    assert.equal(doc.indicator, true);
    assert.equal(doc.progress.tool, 'desktop_wait');
    assert.equal(doc.progress.status, 'acting');
    desktop.end({ id: 1 });
    doc = JSON.parse(readFileSync(join(controlDir, 'activity.json'), 'utf8'));
    assert.equal(doc.pending, 0);
    assert.equal(doc.indicator, false);
    desktop.close();

    const headless = createActivityTracker({ controlDir, lane: 'browser', getSettings: () => ({ browserHeaded: false }) });
    headless.begin({ id: 2, name: 'agent_browser_open', args: {} });
    await new Promise((r) => setTimeout(r, 20));
    doc = JSON.parse(readFileSync(join(controlDir, 'activity.json'), 'utf8'));
    assert.equal(doc.pending, 0, 'headless browser work never arms the overlay');
    assert.equal(doc.progress.tool, 'agent_browser_open');
    headless.end({ id: 2 });
    const headed = createActivityTracker({ controlDir, lane: 'browser', getSettings: () => ({ browserHeaded: true }) });
    headed.begin({ id: 3, name: 'agent_browser_click', args: {} });
    await new Promise((r) => setTimeout(r, 20));
    doc = JSON.parse(readFileSync(join(controlDir, 'activity.json'), 'utf8'));
    assert.equal(doc.pending, 1, 'a visible browser lane arms the overlay');
    headed.end({ id: 3 });
    headed.close();
  } finally {
    try { rmSync(controlDir, { recursive: true, force: true }); } catch { /* temp */ }
  }
});

test('3.5.0 relay Esc stop: blocked calls are refused and running calls are aborted without a duplicate answer', async () => {
  const sent = [];
  const out = [];
  let block = null;
  const relay = createPolicyRelay({
    lane: 'desktop',
    child: { stdin: { write(line) { sent.push(JSON.parse(line)); }, end() {} } },
    blocked: () => block,
    write: (line) => out.push(JSON.parse(line)),
  });
  relay.onHostData(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'desktop_list_windows', arguments: {} } }) + '\n');
  assert.equal(sent.length, 1, 'the call reached the engine');
  relay.abortPending('COMPUTER_USE_STOPPED_BY_USER: stopped');
  assert.equal(out.at(-1).id, 1);
  assert.equal(out.at(-1).result.isError, true);
  assert.ok(out.at(-1).result.content[0].text.includes('COMPUTER_USE_STOPPED_BY_USER'));
  // the engine's late answer for the aborted call is swallowed
  const before = out.length;
  relay.onChildData(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: 'late' }] } }) + '\n');
  assert.equal(out.length, before, 'no duplicate answer for the aborted call');
  block = 'COMPUTER_USE_STOPPED_BY_USER: stopped';
  relay.onHostData(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'desktop_wait', arguments: {} } }) + '\n');
  assert.equal(sent.length, 1, 'a blocked call never reaches the engine');
  assert.equal(out.at(-1).id, 2);
  assert.ok(out.at(-1).result.content[0].text.includes('COMPUTER_USE_STOPPED'));
});
