import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { randomBytes } from 'node:crypto';

export async function checkAgents(base, call, admin, agentExe, cwd, sql) {
  const sockets = [];
  const wsUrl = base.replace('http:', 'ws:') + '/ws/agent';
  const open = async token => {
    const ws = new WebSocket(wsUrl + '?token=' + encodeURIComponent(token));
    sockets.push(ws);
    await once(ws, 'open', { signal: AbortSignal.timeout(5000) });
    return ws;
  };
  const machines = () => call('/api/machines', 200, admin);
  const until = async (fn, description) => {
    for (let i = 0; i < 80; i++) {
      const value = await fn();
      if (value) return value;
      await wait(250);
    }
    throw Error('Timed out: ' + description);
  };
  const register = (body, status) => call('/api/agent/register', status, { body });
  const fixture = { mac: '02-aa-bb-33-44-55', hostname: 'before', enrollmentKey: randomBytes(32).toString('hex') };
  await register({ ...fixture, mac: '00:00:00:00:00:00' }, 400);
  const pc = await register(fixture, 201);
  const same = await register({ ...fixture, mac: '02:AA:BB:33:44:55' }, 200);
  assert.ok(same.machineId === pc.machineId && same.machineToken === pc.machineToken);
  await register({ ...fixture, enrollmentKey: null }, 400);
  const get = async () => (await machines()).find(m => m.id === pc.machineId);
  assert.equal((await get()).status, 'Pending');
  const first = await open(pc.machineToken);
  first.send(JSON.stringify({ type: 'startup', ...{ mac: fixture.mac, hostname: 'updated', cpu: 'new CPU', ram: 16384, os: 'new OS', ip: '192.0.2.1' } }));
  const updated = await until(async () => { const m = await get(); return m.hostname === 'updated' && m; }, 'inventory sync');
  assert.deepEqual([updated.os, updated.cpu, updated.ramMb, updated.ipAddress], ['new OS', 'new CPU', 16384, '192.0.2.1']);
  const second = await open(pc.machineToken);
  const ack = once(second, 'message', { signal: AbortSignal.timeout(5000) });
  second.send('{"type":"heartbeat"}');
  assert.equal(JSON.parse((await ack)[0].data).type, 'heartbeatAck');
  await until(() => first.readyState === WebSocket.CLOSED, 'replaced socket');
  assert.equal((await get()).status, 'Online');
  second.send('{"type":"metrics","cpuPct":101}');
  second.send('{"type":"metrics","cpuPct":42,"ramPct":32,"diskFreePct":9}');
  await until(async () => (await get()).status === 'Offline', 'silent socket timeout');
  assert.equal(sql('SELECT count(*) FROM "MachineMetrics"'), '1');
  assert.equal(sql('SELECT "DiskFreePct" FROM "MachineMetrics"'), '9');
  const third = await open(pc.machineToken);
  third.send('{"type":"startup","mac":"02:01:02:03:04:05","hostname":"wrong"}');
  await until(() => third.readyState === WebSocket.CLOSED, 'mismatched identity');
  assert.equal((await get()).hostname, 'updated');
  await open(pc.machineToken);
  await call('/api/machines/' + pc.machineId + '/reset-key', 204, { method: 'POST', token: admin.token });
  await until(async () => (await get()).status === 'Offline', 'reset disconnect');
  await assert.rejects(open(pc.machineToken));
  const reset = await register({ ...fixture, enrollmentKey: randomBytes(32).toString('hex') }, 200);
  assert.equal(reset.machineId, pc.machineId);
  for (const ws of sockets) ws.close();
  console.log('PASS registration retry, inventory, telemetry, replacement, timeout, identity, reset');

  const dir = join(cwd, 'isolated-agent');
  mkdirSync(dir);
  const exe = join(dir, 'agent.exe');
  copyFileSync(agentExe, exe);
  writeFileSync(join(dir, 'config.toml'), 'api_url = "' + base + '"\nws_url = "' + wsUrl +
    '"\nmachine_token = ""\nlog_level = "info"\nmetrics_interval_secs = 1\nheartbeat_interval_secs = 1\n');
  const run = () => spawn(exe, [], { cwd: dir, windowsHide: true, stdio: 'ignore' });
  const stop = async child => {
    if (child.exitCode === null && child.signalCode === null) {
      const ended = once(child, 'exit'); child.kill(); await ended;
    }
  };
  const before = new Set((await machines()).map(m => m.id));
  let child = run();
  try {
    const agent = await until(async () => (await machines()).find(m => !before.has(m.id) && m.status === 'Online'), 'compiled agent online');
    assert.ok(agent.hostname && agent.cpu && agent.os && agent.ramMb > 0);
    await until(() => Number(sql('SELECT count(*) FROM "MachineMetrics"')) >= 3, 'Rust metrics persisted');
    const byId = async () => (await machines()).find(m => m.id === agent.id);
    await until(async () => (await byId()).lastSeenAt > agent.lastSeenAt, 'Rust heartbeat');
    const key = readFileSync(join(dir, 'config.toml'), 'utf8').match(/machine_token\s*=\s*"([^"]+)"/)[1];
    const replacement = await open(key);
    await wait(100);
    replacement.close();
    await until(async () => (await byId()).status === 'Offline', 'replacement disconnect');
    await until(async () => (await byId()).status === 'Online', 'automatic Rust reconnect');
    await stop(child);
    await until(async () => (await byId()).status === 'Offline', 'Rust disconnect');
    child = run();
    await until(async () => (await byId()).status === 'Online', 'Rust restart reuses key');
    assert.deepEqual(new Set((await machines()).map(m => m.id)), new Set([...before, agent.id]));
    console.log('PASS compiled Rust agent enrollment, heartbeat, metrics, disconnect, reconnect, restart with same identity');
  } finally { await stop(child); }
}
