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
  const r = await call('POST', '/users', { username: name, email: `${name}@x.example`, password: 'first-pass', role }, admin);
  assert.equal(r.status, 200, r.error);
  return { id: r.data.id, name, token: (await login(name, 'first-pass')).token };
};
const staff = await user('ITStaff');
const viewer = await user('Viewer');
const adminId = (await call('GET', '/users', null, admin)).data.find((u) => u.username === 'admin').id;

assert.equal((await call('POST', '/users', { username: 'x', email: 'x', password: 'first-pass', role: 'Boss' }, admin)).status, 400);
assert.equal((await call('POST', '/users', { username: 'y', email: 'y', password: 'first-pass', role: 'Admin' }, staff.token)).status, 403);
assert.match((await call('PATCH', `/users/${adminId}/password`, { newPassword: 'stolen-pass' }, staff.token)).error, /Only an admin/);
assert.match((await call('PATCH', `/users/${staff.id}/password`, { newPassword: 'second-pass' }, staff.token)).error, /current password/);
assert.equal((await call('PATCH', `/users/${staff.id}/password`, { newPassword: 'second-pass', currentPassword: 'first-pass' }, staff.token)).status, 204);
assert.match((await call('PATCH', `/users/${adminId}`, { username: 'z', email: 'z' }, staff.token)).error, /own profile/);
assert.match((await call('PUT', `/users/${adminId}/role`, { role: 'Viewer' }, admin)).error, /own role/);
done('only admins manage users; own password needs the old one');

for (const [m, p] of [['POST', '/employees'], ['POST', '/inventory'], ['POST', '/canvas'], ['POST', '/forms'], ['POST', `/machines/${adminId}/tasks`], ['PUT', `/machines/${adminId}/employee`]])
  assert.equal((await call(m, p, {}, viewer.token)).status, 403, `viewer ${m} ${p}`);
for (const p of ['/employees', '/inventory', '/machines', '/tasks', '/canvas', '/forms']) assert.equal((await call('GET', p, null, viewer.token)).status, 200, p);
assert.equal((await call('GET', '/audit', null, staff.token)).status, 403);
assert.equal((await call('POST', `/forms/${adminId}/approve`, {}, staff.token)).status, 403);
done('viewers can look but not change; staff cannot approve or read the audit log');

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

const mac = `02:00:${tag.slice(-8).replace(/../g, '$&:').slice(0, -1)}`;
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

const task = (await call('POST', `/machines/${pc.machineId}/tasks`, { action: 'assign', payload: '{}' }, staff.token)).data;
assert.equal((await call('PATCH', `/tasks/${task.id}/status`, { status: 'cancelled' }, staff.token)).data.status, 'Cancelled');
assert.match((await call('PATCH', `/tasks/${task.id}/status`, { status: 'completed' }, staff.token)).error, /already finished/);
const found = (await call('GET', `/tasks?status=Cancelled&q=chk-${tag}`, null, viewer.token)).data;
assert.deepEqual([found.total, found.items[0].createdByName], [1, staff.name]);
assert.equal((await call('GET', `/tasks?status=Completed&q=chk-${tag}`, null, viewer.token)).data.total, 0);
done('tasks can be cancelled, finished tasks stay finished, filters work');

assert.equal((await call('PUT', `/machines/${pc.machineId}/employee`, { employeeId: emp.id }, staff.token)).status, 204);
assert.equal((await call('PUT', `/inventory/${item.id}/machine`, { machineId: pc.machineId }, staff.token)).status, 204);
assert.equal((await call('GET', '/machines', null, admin)).data.find((m) => m.id === pc.machineId).assignedEmployeeName, 'Pay Changed');
const plan = (await call('POST', '/canvas', { department: `T-${tag}`, floor: 1 }, staff.token)).data;
const saved = await call('PUT', `/canvas/${plan.id}`, { layoutJson: JSON.stringify({ rooms: [{ slots: [{ id: 's', machineId: pc.machineId }] }] }), clientUpdatedAt: plan.updatedAt }, staff.token);
assert.equal(saved.status, 200, 'the time a save returns must work for the next save');
assert.match((await call('DELETE', `/machines/${pc.machineId}`, null, admin)).error, /floor plan/);
assert.equal((await call('PUT', `/canvas/${plan.id}`, { layoutJson: '{"rooms":[]}', clientUpdatedAt: saved.data.updatedAt }, staff.token)).status, 200);
assert.equal((await call('DELETE', `/machines/${pc.machineId}`, null, admin)).status, 204);
assert.equal(await status(), undefined);
assert.equal((await call('GET', '/inventory', null, admin)).data.find((i) => i.id === item.id).assignedMachineId, null);
done('assign people and items; a PC can be removed only when offline and off the plan');

const pc2 = (await call('POST', '/agent/register', { ...reg, mac: mac.replace(/^02/, '06'), hostname: `RMT-${tag}` })).data;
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
const mine = await openHub(staff.token); const other = await openHub(admin);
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
assert.equal((await call('POST', '/inventory', { name: 'Now allowed' }, viewer.token)).status, 201);
assert.equal((await call('DELETE', `/users/${viewer.id}`, null, admin)).status, 204);
assert.equal((await call('GET', '/employees', null, viewer.token)).status, 401);
assert.equal((await call('POST', `/users/${viewer.id}/activate`, null, admin)).status, 204);
assert.equal((await call('GET', '/employees', null, viewer.token)).status, 200);
done('role changes and deactivation work at once, on the same sign-in');

const log = (await call('GET', '/audit?pageSize=100', null, admin)).data.items;
for (const [action, who] of [['Employee.Created', 'admin'], ['Employee.Updated', staff.name], ['Inventory.Created', staff.name], ['Canvas.Updated', staff.name], ['Settings.Updated', staff.name], ['Machine.Deleted', 'admin'], ['UserRoleChanged', 'admin']])
  assert.ok(log.some((l) => l.action === action && l.username === who), `${action} by ${who}`);
done('the audit log says who did what');
console.log('All checks passed.');
