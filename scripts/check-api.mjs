// Checks the API's rules: roles, sign-in, tasks, PC keys, remote access, forms, audit log.
// It changes data, so it only runs against an API on a throwaway database:
//   DB_NAME=eit_tmp_check API_URL=http://localhost:5065 node scripts/check-api.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';

const { API_URL, DB_NAME } = process.env;
if (!DB_NAME?.startsWith('eit_tmp_') || !API_URL) throw new Error('Set API_URL, and DB_NAME to a database called eit_tmp_...');

async function call(method, path, body, token) {
  const res = await fetch(`${API_URL}/api${path}`, {
    method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body),
  });
  const text = await res.text();
  let data = text; try { data = JSON.parse(text); } catch { /* html or empty */ }
  return { status: res.status, data, error: data?.error };
}
function sql(q) {
  const psql = [process.env.PSQL, `${homedir()}/pgsql-18/bin/psql.exe`].find((p) => p && existsSync(p)) ?? 'psql';
  const r = spawnSync(psql, ['-h', 'localhost', '-U', 'postgres', '-d', DB_NAME, '-tAc', q], { env: { PGPASSWORD: 'postgres', ...process.env }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); return r.stdout.trim();
}
const tag = Date.now().toString(36);
const login = async (u, p) => (await call('POST', '/auth/login', { username: u, password: p })).data;
const done = (name) => console.log('ok  ', name);

const adminLogin = await login('admin', 'Admin@123');
const admin = adminLogin.token;
assert.equal(adminLogin.role, 'Admin');
const user = async (role) => {
  const name = `${role}-${tag}`.toLowerCase();
  const person = (await call('POST', '/employees', { firstName: role, lastName: tag, email: `${name}@x.example` }, admin)).data;
  const r = await call('POST', '/users', { username: name, email: `${name}@x.example`, password: 'first-pass', role, employeeId: person.id }, admin);
  assert.equal(r.status, 200, r.error);
  return { id: r.data.id, name, employeeId: person.id, token: (await login(name, 'first-pass')).token };
};
const staff = await user('ITStaff');
const viewer = await user('Viewer');
const hr = await user('HR');
const agent1 = await user('Agent');
const account = (body) => call('POST', '/users', { username: `n-${tag}`, email: `n-${tag}@x.example`, password: 'first-pass', role: 'Agent', ...body }, admin);
assert.match((await account({})).error, /Choose the employee/);
assert.match((await account({ employeeId: hr.employeeId })).error, /already has an account/);
const adminId = (await call('GET', '/users', null, admin)).data.find((u) => u.username === 'admin').id;

assert.equal((await call('POST', '/users', { username: 'x', email: 'x', password: 'first-pass', role: 'Boss' }, admin)).status, 400);
assert.equal((await call('POST', '/users', { username: 'y', email: 'y', password: 'first-pass', role: 'Admin' }, staff.token)).status, 403);
assert.match((await call('PATCH', `/users/${adminId}/password`, { newPassword: 'stolen-pass' }, staff.token)).error, /Only an admin/);
assert.match((await call('PATCH', `/users/${staff.id}/password`, { newPassword: 'second-pass' }, staff.token)).error, /current password/);
assert.equal((await call('PATCH', `/users/${staff.id}/password`, { newPassword: 'second-pass', currentPassword: 'first-pass' }, staff.token)).status, 204);
assert.equal((await call('GET', '/machines', null, staff.token)).status, 401);
staff.token = (await login(staff.name, 'second-pass')).token;
assert.match((await call('PATCH', `/users/${adminId}`, { username: 'z', email: 'z' }, staff.token)).error, /own profile/);
assert.match((await call('PUT', `/users/${adminId}/role`, { role: 'Viewer' }, admin)).error, /own role/);
done('only admins manage users; own password needs the old one');

for (const [m, p] of [['POST', '/employees'], ['POST', '/inventory'], ['POST', '/canvas'], ['POST', '/forms'], ['POST', `/machines/${adminId}/tasks`], ['PUT', `/machines/${adminId}/employee`]])
  assert.equal((await call(m, p, {}, viewer.token)).status, 403, `viewer ${m} ${p}`);
for (const p of ['/employees', '/inventory', '/machines', '/tasks', '/canvas', '/forms']) assert.equal((await call('GET', p, null, viewer.token)).status, 200, p);
assert.equal((await call('GET', '/audit', null, staff.token)).status, 403);
assert.equal((await call('POST', `/forms/${adminId}/approve`, {}, staff.token)).status, 403);
done('viewers can look but not change; staff cannot approve or read the audit log');

for (const p of ['/inventory', '/machines', '/machines/alerts', '/tasks', '/canvas', '/forms', '/user-settings', '/audit']) {
  assert.equal((await call('GET', p, null, hr.token)).status, 403, `hr ${p}`);
  assert.equal((await call('GET', p, null, admin)).status, 200, `admin ${p}`);
}
assert.equal((await fetch(`${API_URL}/hubs/machines/negotiate?negotiateVersion=1&access_token=${hr.token}`, { method: 'POST' })).status, 403, 'live connection');
for (const u of [hr, staff, viewer]) assert.deepEqual((await call('GET', '/users', null, u.token)).data.map((x) => x.id), [u.id], 'only their own account');
const hired = await call('POST', '/employees', { firstName: 'By', lastName: 'HR', email: `hired-${tag}@x.example`, salaryType: 'monthly', salaryRate: 50 }, hr.token);
assert.deepEqual([hired.status, hired.data.salaryRate], [201, 50]);
assert.equal((await call('DELETE', `/employees/${hired.data.id}`, null, hr.token)).status, 204);
done('HR only reaches employees, with pay; admin reaches everything');

const mail = `pay-${tag}@x.example`;
const emp = (await call('POST', '/employees', { firstName: 'Pay', lastName: 'Test', email: mail, salaryType: 'monthly', salaryRate: 123 }, admin)).data;
const seen = (await call('GET', '/employees', null, staff.token)).data.find((e) => e.id === emp.id);
assert.equal(seen.salaryRate, null);
assert.equal((await call('PUT', `/employees/${emp.id}`, { ...seen, lastName: 'Changed' }, staff.token)).status, 200);
const after = (await call('GET', '/employees', null, admin)).data.find((e) => e.id === emp.id);
assert.deepEqual([after.lastName, after.salaryRate, after.salaryType], ['Changed', 123, 'monthly']);
assert.match((await call('POST', '/employees', { firstName: 'A', lastName: 'B', email: mail.toUpperCase() }, admin)).error, /already has this email/);
done('staff cannot see or wipe pay; duplicate employee email refused');

const item = (await call('POST', '/inventory', { name: 'Thing', serialNumber: `S-${tag}` }, staff.token)).data;
assert.match((await call('POST', '/inventory', { name: 'Other', serialNumber: `s-${tag}` }, staff.token)).error, /serial number/);
assert.equal((await call('PUT', `/inventory/${item.id}`, { name: 'Thing 2', serialNumber: `S-${tag}` }, staff.token)).status, 200);
done('duplicate serial refused, saving the same item is fine');

const mac = `02:00:${Date.now().toString(16).slice(-8).replace(/../g, '$&:').slice(0, -1)}`.toUpperCase();
const reg = { mac, hostname: `CHK-${tag}`, os: 'x', cpu: 'x', ram: 1, ip: '127.0.0.1' };
const pc = (await call('POST', '/agent/register', reg)).data;
const status = async () => (await call('GET', '/machines', null, admin)).data.find((m) => m.id === pc.machineId)?.status;
assert.equal(await status(), 'Pending');
assert.equal((await call('POST', '/agent/register', reg)).status, 400);
assert.equal((await call('POST', `/machines/${pc.machineId}/reset-key`, null, staff.token)).status, 403);
assert.equal((await call('POST', `/machines/${pc.machineId}/reset-key`, null, admin)).status, 204);
const again = (await call('POST', '/agent/register', reg)).data;
assert.equal(again.machineId, pc.machineId); assert.notEqual(again.machineToken, pc.machineToken);
assert.equal((await call('POST', '/agent/register', reg)).status, 400);
done('a MAC address alone does not give the PC key; reset allows one new registration');

const connect = (t) => new Promise((ok, bad) => { const ws = new WebSocket(`${API_URL.replace('http', 'ws')}/ws/agent?token=${encodeURIComponent(t)}`); ws.onopen = () => ok(ws); ws.onerror = bad; });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The gap lets the first one finish signing in, also on a server that just started
const first = await connect(again.machineToken); await wait(500); const second = await connect(again.machineToken);
await wait(300); first.close(); await wait(500);
assert.equal(await status(), 'Online');
assert.match((await call('DELETE', `/machines/${pc.machineId}`, null, admin)).error, /online/);
second.close(); await wait(500);
assert.equal(await status(), 'Offline');
done('an old connection closing does not take a reconnected PC offline');

const kinds = async () => (await call('GET', '/machines/alerts', null, viewer.token)).data.filter((a) => a.machineId === pc.machineId).map((a) => a.kind);
const setPc = (status, seen) => sql(`update "Machines" set "Status"='${status}', "LastSeenAt"=${seen} where "Id"='${pc.machineId}'`);
/** Samples every 10 seconds between two moments, in seconds ago. */
const samples = (from, to, cpu, free = 'null') => sql(`insert into "MachineMetrics" ("MachineId","CpuPct","DiskFreePct","RecordedAt") select '${pc.machineId}',${cpu},${free},now()-make_interval(secs=>s) from generate_series(${to},${from},10) s`);
const forget = () => sql(`delete from "MachineMetrics" where "MachineId"='${pc.machineId}'`);
setPc('Offline', "now()-interval '4 minutes'"); assert.deepEqual(await kinds(), []);
setPc('Offline', "now()-interval '6 minutes'"); assert.deepEqual(await kinds(), ['offline']);
setPc('Pending', 'null'); assert.deepEqual(await kinds(), []);
setPc('Online', 'now()'); assert.deepEqual(await kinds(), [], 'no samples yet');
samples(630, 0, 90, 10); assert.deepEqual(await kinds(), ['cpu'], '90% for 10 minutes; 10% free is not under 10%');
forget(); samples(560, 0, 95); assert.deepEqual(await kinds(), [], 'only 9 minutes');
forget(); samples(630, 300, 95); samples(290, 290, 89); samples(280, 0, 95); assert.deepEqual(await kinds(), [], 'one dip');
forget(); samples(630, 400, 95); samples(200, 0, 95); assert.deepEqual(await kinds(), [], 'silent for 200 seconds');
forget(); samples(900, 200, 95); assert.deepEqual(await kinds(), [], 'nothing recent');
forget(); samples(700, 620, 20); samples(610, 0, 95); assert.deepEqual(await kinds(), ['cpu'], 'calm before the 10 minutes');
forget(); samples(20, 0, 5, 9); assert.deepEqual(await kinds(), ['disk']);
forget(); samples(20, 10, 5, 3); samples(0, 0, 5, 40); assert.deepEqual(await kinds(), [], 'space was freed');
forget(); samples(630, 0, 99, 2); assert.deepEqual(await kinds(), ['disk', 'cpu'], 'worst first');
setPc('Offline', "now()-interval '1 hour'"); assert.deepEqual(await kinds(), ['offline'], 'old numbers of an offline PC do not count');
done('alerts: 10 busy minutes, a drive under 10%, offline over 5 minutes');

const plan = (await call('POST', '/canvas', { department: `T-${tag}`, floor: 1 }, staff.token)).data;
const putPlan = (version, rooms) => call('PUT', '/canvas/' + plan.id, { layoutJson: JSON.stringify({ rooms }), clientUpdatedAt: version }, staff.token);
const saved = await putPlan(plan.updatedAt, [{ slots: [{ id: 's', machineId: null }] }]);
assert.equal(saved.status, 200);
assert.equal((await putPlan(plan.updatedAt, [])).status, 409);
const placement = async (action) => (await call('POST', '/machines/' + pc.machineId + '/tasks', {
  action, payload: JSON.stringify({ layoutId: plan.id, slotId: 's', machineId: pc.machineId }),
}, staff.token)).data;
const finishPlacement = async (action) => {
  const pending = await placement(action);
  assert.equal((await call('PATCH', '/tasks/' + pending.id + '/status', { status: 'completed' }, staff.token)).status, 200);
};
const task = await placement('assign');
assert.equal((await call('PATCH', `/tasks/${task.id}/status`, { status: 'cancelled' }, staff.token)).data.status, 'Cancelled');
assert.match((await call('PATCH', `/tasks/${task.id}/status`, { status: 'completed' }, staff.token)).error, /already finished/);
const found = (await call('GET', `/tasks?status=Cancelled&q=chk-${tag}`, null, viewer.token)).data;
assert.deepEqual([found.total, found.items[0].createdByName], [1, staff.name]);
assert.equal((await call('GET', `/tasks?status=Completed&q=chk-${tag}`, null, viewer.token)).data.total, 0);
done('tasks can be cancelled, finished tasks stay finished, filters work');

assert.equal((await call('PUT', `/machines/${pc.machineId}/employee`, { employeeId: emp.id }, staff.token)).status, 204);
assert.equal((await call('PUT', `/inventory/${item.id}/machine`, { machineId: pc.machineId }, staff.token)).status, 204);
assert.equal((await call('GET', '/machines', null, admin)).data.find((m) => m.id === pc.machineId).assignedEmployeeName, 'Pay Changed');
await finishPlacement('assign');
assert.match((await call('DELETE', `/machines/${pc.machineId}`, null, admin)).error, /floor plan/);
await finishPlacement('unassign');
assert.equal((await call('DELETE', `/machines/${pc.machineId}`, null, admin)).status, 204);
assert.equal(await status(), undefined);
assert.equal((await call('GET', '/inventory', null, admin)).data.find((i) => i.id === item.id).assignedMachineId, null);
done('assign people and items; a PC can be removed only when offline and off the plan');

const pc2 = (await call('POST', '/agent/register', { ...reg, mac: mac.replace(/^02/, '06'), hostname: `RMT-${tag}` })).data;
for (const p of ['/employees', '/machines', '/inventory', '/tasks', '/canvas', '/forms', '/user-settings', '/audit']) assert.equal((await call('GET', p, null, agent1.token)).status, 403, `agent ${p}`);
assert.equal((await fetch(`${API_URL}/hubs/machines/negotiate?negotiateVersion=1&access_token=${agent1.token}`, { method: 'POST' })).status, 403, 'agent live connection');
await call('PUT', `/machines/${pc2.machineId}/employee`, { employeeId: agent1.employeeId }, staff.token);
const report = (t, body = {}) => call('POST', '/tickets', { title: 'No sound', category: 'Headset', urgent: true, ...body }, t);
for (const t of [viewer.token, hr.token]) assert.equal((await report(t)).status, 403);
assert.match((await report(agent1.token, { title: ' ' })).error, /what is wrong/); assert.match((await report(agent1.token, { category: 'Pizza' })).error, /about/);
const mineT = (await report(agent1.token)).data; const itsT = (await report(staff.token, { title: 'Order cables', category: 'Other', urgent: false })).data;
assert.deepEqual([mineT.status, mineT.machineHostname, mineT.createdByName], ['Open', `RMT-${tag}`, `Agent ${tag}`], 'the PC is filled in');
const tickets = async (t, q = '') => (await call('GET', `/tickets?q=${q}`, null, t)).data;
assert.deepEqual((await tickets(agent1.token)).items.map((x) => x.id), [mineT.id], 'an agent sees only their own');
assert.ok((await tickets(staff.token)).items.length >= 2); assert.equal((await tickets(hr.token)).items, undefined);
assert.equal((await tickets(staff.token, `%23${mineT.number}`)).items[0].id, mineT.id);
const step = (status, resolution, t = staff.token, id = mineT.id) => call('PATCH', `/tickets/${id}`, { status, resolution }, t);
assert.equal((await step('Resolved', 'x', agent1.token)).status, 403);
assert.equal((await step('InProgress')).data.assignedToName, `ITStaff ${tag}`);
assert.match((await step('InProgress')).error, /already/); assert.match((await step('Resolved', ' ')).error, /how it was solved/);
assert.deepEqual([(await step('Resolved', 'New headset')).data.resolution, (await tickets(agent1.token)).items[0].status], ['New headset', 'Resolved']);
assert.equal((await step('Open')).data.assignedToName, null);
for (let i = 0; i < 9; i++) assert.equal((await report(agent1.token)).status, 200);
assert.match((await report(agent1.token)).error, /10 open tickets/);
await step('Resolved', 'done', staff.token, itsT.id);
done('agents reach only their own tickets, IT solves them');

const thing = (await call('POST', '/inventory', { name: 'Test mouse', serialNumber: `M-${tag}` }, staff.token)).data;
const moveItem = (machineId, t = staff.token) => call('POST', `/inventory/${thing.id}/move`, { machineId, reason: 'desk 4' }, t);
const itemPc = async () => (await call('GET', '/inventory', null, staff.token)).data.find((i) => i.id === thing.id)?.assignedMachineId;
const finish = (id, status) => call('PATCH', `/tasks/${id}/status`, { status }, staff.token);
assert.equal((await moveItem(pc2.machineId, viewer.token)).status, 403);
assert.match((await moveItem(null)).error, /not attached/);
assert.match((await call('POST', `/machines/${pc2.machineId}/tasks`, { action: 'attach', payload: JSON.stringify({ itemId: thing.id }) }, staff.token)).error, /inventory/);
const bring = (await moveItem(pc2.machineId)).data;
assert.deepEqual([bring.action, bring.status, JSON.parse(bring.payload).itemName, await itemPc()], ['attach', 'Pending', 'Test mouse', null], 'nothing moves yet');
assert.match((await moveItem(pc2.machineId)).error, /open task/);
assert.equal((await finish(bring.id, 'cancelled')).status, 200); assert.equal(await itemPc(), null, 'cancelled');
assert.equal((await finish((await moveItem(pc2.machineId)).data.id, 'completed')).status, 200); assert.equal(await itemPc(), pc2.machineId);
assert.match((await moveItem(pc2.machineId)).error, /already attached/);
const away = (await moveItem(null)).data;
assert.equal(await itemPc(), pc2.machineId, 'still there until the task is complete');
assert.equal((await finish(away.id, 'completed')).status, 200); assert.equal(await itemPc(), null);
const add = async (type) => (await call('POST', '/inventory', { name: `Kit ${type}`, type, serialNumber: `${type}-${Math.random()}-${tag}` }, staff.token)).data.id;
const bringItem = (id, machineId = pc2.machineId) => call('POST', `/inventory/${id}/move`, { machineId }, staff.token);
const [m1, m2, m3, h1, h2, ups] = [await add('Monitor'), await add('LED monitor'), await add('MONITOR'), await add('Headset'), await add('USB Headset'), await add('Power')];
await finish((await bringItem(m1)).data.id, 'completed');
const screen2 = (await bringItem(m2)).data;
assert.match((await bringItem(m3)).error, /already has 2 monitors/, 'one attached and one on its way');
assert.match((await call('PUT', `/inventory/${m3}/machine`, { machineId: pc2.machineId }, staff.token)).error ?? '', /^$/, 'one is attached, so a direct import still fits');
assert.match((await finish(screen2.id, 'completed')).error, /2 monitors/, 'checked again when the task is completed');
await finish(screen2.id, 'cancelled');
assert.equal((await call('PUT', `/inventory/${h1}/machine`, { machineId: pc2.machineId }, staff.token)).status, 204);
assert.match((await bringItem(h2)).error, /already has a headset/);
const oldOut = (await bringItem(h1, null)).data; const newIn = (await bringItem(h2)).data;
assert.equal(newIn.status, 'Pending', 'a swap may be planned while the old one is on its way out');
assert.match((await finish(newIn.id, 'completed')).error, /headset/, 'but the old one has to go first');
await finish(oldOut.id, 'completed'); assert.equal((await finish(newIn.id, 'completed')).status, 200);
assert.equal((await call('PUT', `/inventory/${ups}/machine`, { machineId: pc2.machineId }, staff.token)).status, 204, 'no limit for other items');
assert.match((await call('PUT', `/inventory/${ups}`, { name: 'x', type: 'Webcam headset', serialNumber: null }, staff.token)).error, /already has a headset/, 'nor by changing the type');
for (const id of [m1, m2, m3, h1, h2, ups]) await call('DELETE', `/inventory/${id}`, null, staff.token);
done('a PC takes 2 monitors and 1 of each other kit item, on every way in');

const lost = (await moveItem(pc2.machineId)).data;
await call('DELETE', `/inventory/${thing.id}`, null, staff.token);
assert.match((await finish(lost.id, 'completed')).error, /deleted/);
assert.equal((await finish(lost.id, 'cancelled')).status, 200);
done('items move only when their task is completed, one task at a time');

const remote = (body, t = staff.token) => call('POST', `/machines/${pc2.machineId}/remote`, body, t);
/** The app's live connection, spoken by hand. got() lists what the server sent under a name. */
async function openHub(t) {
  const { connectionId, connectionToken } = await (await fetch(`${API_URL}/hubs/machines/negotiate?negotiateVersion=1&access_token=${t}`, { method: 'POST' })).json();
  const ws = new WebSocket(`${API_URL.replace('http', 'ws')}/hubs/machines?id=${connectionToken}&access_token=${t}`);
  const seen = [];
  const say = (m) => ws.send(`${JSON.stringify(m)}\u001e`);
  ws.onmessage = ({ data }) => seen.push(...data.split('\u001e').filter(Boolean).map((x) => JSON.parse(x)));
  await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
  say({ protocol: 'json', version: 1 }); await wait(200);
  return { connectionId, ws, invoke: (target, ...args) => say({ type: 1, target, arguments: args }), got: (name) => seen.filter((m) => m.target === name).map((m) => m.arguments) };
}
let mine = await openHub(staff.token); const other = await openHub(admin);
const ask = { control: true, connectionId: mine.connectionId };
assert.equal((await remote(ask, viewer.token)).status, 403);
assert.match((await remote(ask)).error, /not online/);
const agent = await connect(pc2.machineToken); const orders = [];
agent.onmessage = ({ data }) => orders.push(JSON.parse(data));
const told = (type) => orders.filter((o) => o.type === type);
const reply = (m) => agent.send(JSON.stringify(m));
await wait(300);
const picture = new Uint8Array(100_000).fill(7);
const events = [{ kind: 'key', code: 'KeyA', down: true }];
/** Asks, and lets the PC allow it. */
const begin = async (control) => {
  const r = await remote({ ...ask, control }); assert.equal(r.status, 200, r.error); await wait(150);
  reply({ type: 'remoteAnswer', sessionId: r.data.sessionId, allowed: true }); await wait(250);
  return r.data.sessionId;
};
const lastEnd = () => mine.got('RemoteEnded').at(-1)?.[0];

const one = (await remote(ask)).data.sessionId; await wait(150);
assert.deepEqual([told('remoteStart')[0].user, told('remoteStart')[0].control], [staff.name, true]);
assert.match((await remote(ask, admin)).error, /already connected/);
mine.invoke('RemoteNext', pc2.machineId); mine.invoke('RemoteInput', pc2.machineId, events); agent.send(picture); await wait(250);
assert.deepEqual([told('remoteNext').length, told('remoteInput').length, mine.got('RemoteFrame').length], [0, 0, 0], 'nothing before the PC allows it');
reply({ type: 'remoteAnswer', sessionId: one, allowed: false, reason: 'No thanks' }); await wait(250);
assert.deepEqual(lastEnd(), { sessionId: one, reason: 'No thanks' });
done('remote access: not for viewers, one at a time, nothing moves before the PC allows it');

const two = await begin(true);
assert.equal(mine.got('RemoteAllowed').at(-1)[0].sessionId, two);
mine.invoke('RemoteNext', pc2.machineId); mine.invoke('RemoteInput', pc2.machineId, events);
other.invoke('RemoteNext', pc2.machineId); other.invoke('RemoteInput', pc2.machineId, events); other.invoke('RemoteEnd', two);
agent.send(picture); await wait(300);
assert.deepEqual([told('remoteNext').length, told('remoteInput').length], [1, 1], 'only the person who asked');
assert.equal(told('remoteInput')[0].events[0].code, 'KeyA');
assert.deepEqual([Buffer.from(mine.got('RemoteFrame')[0][1], 'base64').length, other.got('RemoteFrame').length], [100_000, 0]);
mine.invoke('RemoteEnd', two); await wait(250);
assert.equal(told('remoteEnd').at(-1).sessionId, two);
await begin(false);
mine.invoke('RemoteInput', pc2.machineId, events); await wait(200);
assert.equal(told('remoteInput').length, 1, 'view only');
assert.equal((await call('PUT', `/users/${staff.id}/role`, { role: 'Viewer' }, admin)).status, 204); await wait(200);
assert.match(lastEnd().reason, /role/);
await call('PUT', `/users/${staff.id}/role`, { role: 'ITStaff' }, admin);
staff.token = (await login(staff.name, 'second-pass')).token;
mine.ws.close();
mine = await openHub(staff.token);
ask.connectionId = mine.connectionId;
const four = await begin(true); agent.close(); await wait(400);
assert.deepEqual(lastEnd(), { sessionId: four, reason: 'The PC went offline.' });
const back = await connect(pc2.machineToken); back.onmessage = agent.onmessage; await wait(200);
const five = (await remote(ask)).data.sessionId; mine.ws.close(); await wait(400);
assert.equal(told('remoteEnd').at(-1).sessionId, five, 'closing the app ends it');
back.close(); other.ws.close();
const remoteLog = (await call('GET', '/audit?pageSize=100', null, admin)).data.items.filter((l) => l.entityId === pc2.machineId || String(l.details).includes(`RMT-${tag}`)).map((l) => l.action);
assert.deepEqual(['Machine.RemoteRequested', 'Machine.RemoteStarted', 'Machine.RemoteEnded'].map((a) => remoteLog.filter((x) => x === a).length), [5, 3, 5]);
done('remote access: private to who asked, view only means view only, every way out ends it, all in the audit log');

await call('PUT', '/user-settings', { gmailSender: 'nobody@x.example', gmailAppPass: 'secret-word' }, staff.token);
assert.match(sql(`select "GmailAppPass" from user_settings where "UserId"='${staff.id}'`), /^enc:(?!.*secret-word)/);
assert.equal((await call('PUT', '/user-settings', { gmailSender: 'other@x.example', gmailAppPass: null }, staff.token)).data.hasAppPass, true);
done('mail password is stored encrypted and kept when left empty');

const form = (await call('POST', '/forms', { type: 'hardware_request', title: '<b>Mouse</b>', payload: '{}', employeeId: emp.id }, staff.token)).data;
sql(`update forms set "Status"='PendingApproval' where "Id"='${form.id}'`);
const link = (action) => { const t = `${action}-${tag}`; sql(`insert into form_action_tokens ("Id","FormId","Token","Action","ExpiresAt","CreatedAt") values (gen_random_uuid(),'${form.id}','${t}','${action}',now()+interval '1 day',now())`); return `/forms/email-action?token=${t}`; };
const formStatus = async () => (await call('GET', '/forms', null, admin)).data.find((f) => f.id === form.id).status;
const approve = link('approve');
const page = await call('GET', approve);
assert.ok(page.data.includes('Yes, confirm') && page.data.includes('&lt;b&gt;Mouse') && !page.data.includes('<b>Mouse'));
assert.equal(await formStatus(), 'PendingApproval');
assert.ok((await call('POST', approve)).data.includes('Done'));
assert.equal(await formStatus(), 'Approved');
assert.ok((await call('POST', approve)).data.includes('Nothing was changed'));
done('opening an approval link decides nothing, confirming does, once');

await call('PUT', `/users/${viewer.id}/role`, { role: 'ITStaff' }, admin);
assert.equal((await call('GET', '/employees', null, viewer.token)).status, 401);
viewer.token = (await login(viewer.name, 'first-pass')).token;
assert.equal((await call('POST', '/inventory', { name: 'Now allowed' }, viewer.token)).status, 201);
assert.equal((await call('DELETE', `/users/${viewer.id}`, null, admin)).status, 204);
assert.equal((await call('GET', '/employees', null, viewer.token)).status, 401);
assert.equal((await call('POST', `/users/${viewer.id}/activate`, null, admin)).status, 204);
assert.equal((await call('GET', '/employees', null, viewer.token)).status, 401);
done('role changes and deactivation revoke prior sign-ins permanently');

const log = (await call('GET', '/audit?pageSize=100', null, admin)).data.items;
for (const [action, who] of [['Employee.Created', 'admin'], ['Employee.Updated', staff.name], ['Inventory.Created', staff.name], ['Canvas.Updated', staff.name], ['Settings.Updated', staff.name], ['Machine.Deleted', 'admin'], ['UserRoleChanged', 'admin']])
  assert.ok(log.some((l) => l.action === action && l.username === who), `${action} by ${who}`);
done('the audit log says who did what');
console.log('All checks passed.');
