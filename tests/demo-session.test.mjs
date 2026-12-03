// The demo flag on the signed-in user drives the demo banner (src/App.tsx), so
// it must be set for the shared demo account - on sign-in AND when a reload
// restores the session - and never for a customer's own account.
// Starts the real server on a free port against a throwaway SQLite file.
// Run: node --test tests/
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const APP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'inspectr-demo-'));
const SQLITE_PATH = join(dir, 'test.db');
let child;

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.unref();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

// Both runs share one database, so a session made in the first is still there
// in the second.
async function startServer(extraEnv) {
  const port = await freePort();
  const env = {
    PATH: process.env.PATH,
    HOME: dir,
    PORT: String(port),
    SQLITE_PATH,
    POSTHOG_HOST: 'http://127.0.0.1:9',
    ...extraEnv,
  };
  // cwd = the temp dir so dotenv cannot pick up the repo's .env.
  child = spawn(process.execPath, [join(APP_DIR, 'server', 'index.js')], { cwd: dir, env, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) return base;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server did not start');
}

function stopServer() {
  if (!child) return Promise.resolve();
  const exited = new Promise((r) => child.once('exit', r));
  child.kill();
  child = null;
  return exited;
}

async function call(base, method, path, { body, sid } = {}) {
  const r = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(sid ? { 'x-session-id': sid } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, json: await r.json() };
}
const sessionUser = async (base, sid) => (await call(base, 'GET', '/api/auth/session', { sid })).json.user;

after(async () => {
  await stopServer();
  rmSync(dir, { recursive: true, force: true });
});

test('demo flag: set for the demo account on sign-in and on restore, never for a customer, gone when the demo is off', async () => {
  let base = await startServer({ ENABLE_DEMO: 'true' });

  const demo = await call(base, 'POST', '/api/auth/demo');
  assert.equal(demo.status, 200);
  assert.equal(demo.json.user.demo, true);
  const demoSid = demo.json.sessionId;

  // A reload restores the session: still the demo, still read-only.
  const restored = await sessionUser(base, demoSid);
  assert.equal(restored.demo, true);
  assert.equal(restored.role, 'viewer');

  // A customer's own account: no flag on sign-up or on restore.
  const reg = await call(base, 'POST', '/api/auth/register', {
    body: { email: 'owner@example.com', password: 'pw-owner-123456', name: 'Owner', companyName: 'Owner Co' },
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.json));
  assert.equal(reg.json.user.demo, undefined);
  const owner = await sessionUser(base, reg.json.sessionId);
  assert.equal(owner.name, 'Owner');
  assert.equal(owner.demo, undefined);
  assert.equal(owner.role, 'admin');

  // Demo switched off: the old demo session reads as signed out; the customer is unaffected.
  await stopServer();
  base = await startServer({});
  assert.equal(await sessionUser(base, demoSid), null);
  assert.equal((await sessionUser(base, reg.json.sessionId)).name, 'Owner');
});
