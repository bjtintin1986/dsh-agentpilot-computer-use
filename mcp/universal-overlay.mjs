// Takeover overlay, progress panel and Esc stop for every MCP client.
//
// In DSH the host process (index.js) runs TakeoverControl (takeover.mjs) and
// publishes activity.json from its tools/execute hook. Outside DSH there is no
// such hook, so the universal entry (bin/arya-mcp.mjs) does the same work here:
//
//   - an activity tracker (createActivityTracker) writes control/activity.json
//     for every engine tool call of the lane process — a visible call (every
//     desktop call; a browser call only while that lane shows a window, exactly
//     like DSH 3.0.1) raises `pending`, so TakeoverControl frames the driven
//     window, shows the "Arya is controlling your computer · Esc Stop" banner
//     and the progress panel;
//   - one process per machine wins the overlay lock and runs TakeoverControl
//     (the helper windows are machine-wide; a second owner would double-draw);
//   - Esc (or the custom stop shortcut) reaches TakeoverControl, which fires
//     onStopped: the relay aborts the calls that are in flight and refuses new
//     ones until the next operation (30 s idle bumps the turn, which resumes
//     the overlay series automatically).
//
// The lease file is merged by owner so the desktop and browser relay processes
// can both write it without clobbering each other.

import { closeSync, existsSync, mkdirSync, openSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TakeoverControl, atomicJson, STOPPED } from './takeover.mjs';
void STOPPED;
import { actionLabel, browserLaneVisible, ACTIVITY_IDLE_MS } from './activity.mjs';
import { readJsonFile } from './settings.mjs';

const OWNER_PRUNE_MS = 60000;
const KEEPALIVE_MS = 1000;

const emptyProgress = (startedAt = 0) => ({ status: 'waiting', step: 0, tool: '', action: '', reasoning: '', reply: '', steps: [], startedAt });

function sleepSync(ms) {
  try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch { /* no Atomics */ }
}

function withLock(file, fn) {
  const until = Date.now() + 2000;
  for (;;) {
    try {
      const fd = openSync(file, 'wx');
      try { writeFileSync(fd, JSON.stringify({ pid: process.pid, at: Date.now() })); } catch { /* best effort */ }
      closeSync(fd);
      break;
    } catch (error) {
      if (error?.code !== 'EEXIST') { try { return fn(); } catch (e) { throw e; } }
      try {
        const st = statSync(file);
        if (Date.now() - st.mtimeMs > 2000) { unlinkSync(file); continue; }
      } catch { continue; }
      if (Date.now() >= until) break;
      sleepSync(5);
    }
  }
  try { return fn(); } finally { try { unlinkSync(file); } catch { /* gone */ } }
}

function ownerProgress(owner) {
  const pending = Number(owner.pending) > 0;
  return {
    status: pending ? (owner.status ?? 'acting') : 'waiting',
    step: owner.step ?? 0,
    tool: owner.tool ?? '',
    action: owner.action ?? '',
    reasoning: '',
    reply: '',
    steps: Array.isArray(owner.steps) ? owner.steps.slice(-24) : [],
    startedAt: owner.startedAt ?? 0,
  };
}

function derive(doc, now = Date.now()) {
  const all = Object.entries(doc.owners && typeof doc.owners === 'object' ? doc.owners : {});
  const owners = all.filter(([, o]) => o && (Number(o.pending) > 0 || now - Number(o.lastActive ?? 0) < ACTIVITY_IDLE_MS));
  const visible = owners.reduce((n, [, o]) => n + Math.max(0, Number(o.visiblePending ?? 0)), 0);
  const active = owners.length > 0;
  const busy = owners.filter(([, o]) => Number(o.pending) > 0).sort((a, b) => Number(b[1].lastActive ?? 0) - Number(a[1].lastActive ?? 0));
  const lead = (busy[0] ?? [...owners].sort((a, b) => Number(b[1].lastActive ?? 0) - Number(a[1].lastActive ?? 0))[0]);
  return {
    active,
    sessionId: lead ? lead[0] : null,
    turn: lead ? Number(lead[1].turn ?? 0) : 0,
    indicator: visible > 0,
    pending: visible,
    expiresAt: active ? now + 5000 : 0,
    progress: lead ? ownerProgress(lead[1]) : emptyProgress(),
    owners: Object.fromEntries(owners),
  };
}

export const activityPath = (controlDir) => join(controlDir, 'activity.json');

function readDoc(file) {
  try {
    const doc = readJsonFile(file);
    return doc && typeof doc === 'object' ? doc : {};
  } catch { return {}; }
}

/** One activity tracker per lane relay process. */
export function createActivityTracker({ controlDir, lane = 'desktop', getSettings = () => ({}), env = process.env } = {}) {
  const file = activityPath(controlDir);
  const lock = file + '.lock';
  const ownerKey = `${process.pid}:${lane}`;
  const calls = new Map();
  let seq = 0;
  let keepAlive = null;

  function update(mutate) {
    try {
      mkdirSync(controlDir, { recursive: true });
      withLock(lock, () => {
        const doc = readDoc(file);
        doc.owners = doc.owners && typeof doc.owners === 'object' ? doc.owners : {};
        const now = Date.now();
        for (const [key, owner] of Object.entries(doc.owners)) {
          if (now - Number(owner?.lastActive ?? 0) > OWNER_PRUNE_MS && !(Number(owner?.pending) > 0)) delete doc.owners[key];
        }
        const owner = doc.owners[ownerKey] ?? {
          key: ownerKey, pid: process.pid, lane, turn: 1, pending: 0, visiblePending: 0,
          lastActive: now, startedAt: now, step: 0, status: 'waiting', tool: '', action: '', steps: [],
        };
        mutate(owner, now);
        owner.lastActive = now;
        doc.owners[ownerKey] = owner;
        atomicJson(file, derive(doc, now));
      });
    } catch { /* the overlay must never break a tool call */ }
  }

  function visibleFor(name) {
    if (/^desktop_/.test(name)) return true;
    if (/^(agent_browser_|vault_fill)/.test(name)) {
      try { return browserLaneVisible(getSettings(), env); } catch { return false; }
    }
    return false;
  }

  return {
    begin({ id, name, args = {} }) {
      const visible = visibleFor(name);
      const label = actionLabel(/^desktop_/.test(name) ? `mcp__arya_desktop__${name}` : `mcp__arya_browser__${name}`, args) || name;
      const step = ++seq;
      calls.set(id, { visible, label, step, name });
      update((owner) => {
        owner.pending = Number(owner.pending) + 1;
        if (visible) owner.visiblePending = Number(owner.visiblePending) + 1;
        owner.step = Number(owner.step || 0) + 1;
        owner.status = 'acting';
        owner.tool = name;
        owner.action = label;
        owner.startedAt = owner.startedAt || Date.now();
        owner.steps = [...(Array.isArray(owner.steps) ? owner.steps : []), { step: owner.step, actions: [{ label, state: 'running' }], reasoning: '', reply: '' }].slice(-24);
      });
      if (!keepAlive) {
        keepAlive = setInterval(() => {
          if (calls.size === 0) { clearInterval(keepAlive); keepAlive = null; return; }
          update(() => {});
        }, KEEPALIVE_MS);
        keepAlive.unref?.();
      }
      void step;
    },
    end({ id }) {
      const call = calls.get(id);
      if (!call) return;
      calls.delete(id);
      update((owner) => {
        owner.pending = Math.max(0, Number(owner.pending) - 1);
        if (call.visible) owner.visiblePending = Math.max(0, Number(owner.visiblePending) - 1);
        if (Number(owner.pending) === 0) owner.status = 'waiting';
        const steps = Array.isArray(owner.steps) ? owner.steps : [];
        for (const entry of steps) for (const action of entry.actions ?? []) if (action.label === call.label && action.state === 'running') action.state = 'done';
        owner.steps = steps;
      });
    },
    bumpTurn() {
      update((owner) => { owner.turn = Number(owner.turn || 0) + 1; owner.pending = 0; owner.visiblePending = 0; owner.status = 'waiting'; });
    },
    pendingCount: () => calls.size,
    close() { if (keepAlive) { clearInterval(keepAlive); keepAlive = null; } },
  };
}

function pidAlive(pid) {
  try { process.kill(Number(pid), 0); return true; } catch (error) { return error?.code === 'EPERM'; }
}

/**
 * One process per machine runs TakeoverControl (frame + banner + progress panel
 * + global Esc). Every lane process writes its activity; whoever gets the lock
 * draws it.
 */
export function createOverlayRunner({ controlDir, getSettings = () => ({}), log = () => {}, onStop = () => {} } = {}) {
  const lock = join(controlDir, 'universal-overlay.lock');
  let owns = false;
  let takeover = null;
  let closed = false;

  function acquire() {
    try { mkdirSync(controlDir, { recursive: true }); } catch { /* best effort */ }
    try {
      const current = readJsonFile(lock);
      if (current && Number(current.pid) !== process.pid && pidAlive(current.pid) && Date.now() - Number(current.at ?? 0) < 12 * 60 * 60 * 1000) return false;
    } catch { /* no lock yet */ }
    try {
      writeFileSync(lock, JSON.stringify({ pid: process.pid, at: Date.now() }));
      return true;
    } catch { return false; }
  }

  function release() {
    if (!owns) return;
    owns = false;
    try {
      const current = readJsonFile(lock);
      if (Number(current?.pid) === process.pid) unlinkSync(lock);
    } catch { /* gone */ }
  }

  return {
    start() {
      if (closed || !acquire()) return false;
      owns = true;
      const configFile = join(controlDir, 'settings.json');
      try {
        if (!existsSync(configFile)) {
          mkdirSync(controlDir, { recursive: true });
          writeFileSync(configFile, JSON.stringify(getSettings(), null, 2));
        }
        // TakeoverControl reads activity.json on every poll: it must exist
        // before the first tool call, or the first poll fails ENOENT and pauses
        // the overlay with COMPUTER_USE_PAUSED.
        if (!existsSync(activityPath(controlDir))) {
          atomicJson(activityPath(controlDir), derive({ owners: {} }));
        }
      } catch { /* TakeoverControl reports a missing config itself */ }
      try {
        takeover = new TakeoverControl({
          configFile,
          stateFile: join(controlDir, 'state.json'),
          activityFile: join(controlDir, 'activity.json'),
          targetFile: join(controlDir, 'target.json'),
          layoutFile: join(controlDir, 'overlay-layout.json'),
          config: getSettings(),
          onStop: (error) => { try { log('takeover stopped: ' + String(error?.message ?? error)); } catch { /* log must not throw */ } },
        });
        takeover.onStopped((error) => { try { onStop(error); } catch { /* listener must not throw */ } });
        return true;
      } catch (error) {
        try { log('takeover overlay unavailable: ' + String(error?.message ?? error)); } catch { /* ignore */ }
        release();
        return false;
      }
    },
    ownsOverlay: () => owns,
    pauseState: () => ({ paused: Boolean(takeover?.paused) }),
    close() {
      if (closed) return;
      closed = true;
      try { takeover?.close?.(); } catch { /* closed */ }
      takeover = null;
      release();
    },
  };
}

export { STOPPED };
