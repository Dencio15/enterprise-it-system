// Called only by run.ps1 -Sessions with a fresh temporary cluster. Never reads the live API address.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
const [dotnet, cwd, port, psql, agentExe] = process.argv.slice(2);
const password = process.env.PLACEMENT_TEST_PASSWORD;
assert.match(password, /^[a-f0-9]{32}$/);
assert.match(port, /^\d{5}$/);
const db = 'Host=127.0.0.1;Port=' + port + ';Database=postgres;Username=placement_test;Password=' + password;
const api = spawn(dotnet, ['EnterpriseIT.Api.dll', '--urls', 'http://127.0.0.1:0'], {
  cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, DOTNET_ENVIRONMENT: 'Development', ASPNETCORE_ENVIRONMENT: 'Development',
    ConnectionStrings__DefaultConnection: db, Jwt__Secret: randomBytes(48).toString('hex'),
    Agent__HeartbeatTimeoutSeconds: '6', Jwt__ExpiryMinutes: '60', Logging__LogLevel__Microsoft__Hosting__Lifetime: 'Information',
    'Logging__LogLevel__Microsoft.Hosting.Lifetime': 'Information' },
});
api.stderr.resume();
try {
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Temporary API did not start')), 30000);
    let log = '';
    api.stdout.on('data', (chunk) => {
      log = (log + chunk).slice(-4096);
      const url = log.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/);
      if (url) { clearTimeout(timer); resolve(url[1]); }
    });
    api.once('exit', () => { clearTimeout(timer); reject(Error('Temporary API exited')); });
  });
  let count = 0;
  async function call(path, expected, { token, cookie, body, method = body ? 'POST' : 'GET', header = true } = {}) {
    const res = await fetch(base + path, { method, signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json', ...(header && { 'X-Enterprise-Session': '1' }),
        ...(token && { Authorization: 'Bearer ' + token }), ...(cookie && { Cookie: cookie }) },
      body: body && JSON.stringify(body) });
    assert.equal(res.status, expected, method + ' ' + path + ' got ' + res.status + ', expected ' + expected);
    count++;
    const text = await res.text();
    const raw = res.headers.get('set-cookie');
    const data = text && res.ok ? JSON.parse(text) : {};
    return Array.isArray(data) ? data : { ...data, cookie: raw?.split(';')[0], raw };
  }
  const login = (username, password = 'fixture-pass', expected = 200) =>
    call('/api/auth/login', expected, { body: { username, password } });
  const refresh = (cookie, expected, header = true) =>
    call('/api/auth/refresh', expected, { cookie, method: 'POST', header });
  const me = (token, expected = 200) => call('/api/auth/session', expected, { token });
  await me(null, 401);
  await login('admin', 'wrong', 401);
  const admin = await login('admin', 'Admin@123');
  assert.match(admin.raw, /httponly/i);
  assert.match(admin.raw, /expires=/i);
  assert.ok(Math.abs(Date.parse(admin.expiresAt) - Date.now() - 3600000) < 10000);
  assert.ok(Math.abs(Date.parse(admin.idleUntil) - Date.now() - 1800000) < 10000);
  await refresh(admin.cookie, 400, false);
  await refresh('enterprise-it-session=invalid', 401);
  const restored = await refresh(admin.cookie, 200);
  assert.notEqual(restored.token, admin.token);
  assert.equal(restored.idleUntil, admin.idleUntil);
  assert.equal((await me(restored.token)).idleUntil, admin.idleUntil);
  const touched = await call('/api/auth/activity', 200, { token: restored.token, cookie: restored.cookie, method: 'POST' });
  assert.ok(Date.parse(touched.idleUntil) > Date.parse(admin.idleUntil));
  console.log('PASS login, restore, refresh and explicit activity');
  if (agentExe) {
    const { checkAgents } = await import('./agent-checks.mjs');
    await checkAgents(base, call, admin, agentExe, cwd, (sql) => execFileSync(psql,
      ['-X', '-h', '127.0.0.1', '-p', port, '-U', 'placement_test', '-d', 'postgres', '-Atc', sql],
      { windowsHide: true, env: { ...process.env, PGPASSWORD: password } }).toString().trim());
  }
  const users = {};
  for (const role of ['HR', 'ITStaff', 'Viewer']) {
    const person = await call('/api/employees', 201, { token: admin.token, body: { firstName: role, lastName: 'Test', email: role + '@example.test' } });
    await call('/api/users', 200, { token: admin.token, body: { username: role, role, employeeId: person.id, email: role + '@example.test', password: 'fixture-pass' } });
    const u = users[role] = await login(role);
    await call('/api/audit', 403, u);
    await call('/api/users', 403, { token: u.token, body: {} });
    await call('/api/employees', 200, u);
    await call('/api/machines', role === 'HR' ? 403 : 200, u);
    await call('/hubs/machines/negotiate?negotiateVersion=1', role === 'HR' ? 403 : 200, { token: u.token, method: 'POST' });
    await call('/api/forms/' + admin.userId + '/approve', 403, { token: u.token, body: {} });
    if (role !== 'ITStaff') await call('/api/canvas', 403, { token: u.token, body: {} });
  }
  await call('/api/audit', 200, admin);
  const record = { firstName: 'Fixture', lastName: 'Test', email: 'pay@example.test', salaryType: 'monthly', salaryRate: 100 };
  const person = await call('/api/employees', 201, { token: users.HR.token, body: record });
  await call('/api/employees', 403, { token: users.Viewer.token, body: record });
  const edited = await call('/api/employees/' + person.id, 200, { method: 'PUT', token: users.ITStaff.token,
    body: { ...record, salaryRate: 200, isActive: true } });
  assert.equal(edited.salaryRate, null);
  for (const user of [admin, ...Object.values(users)]) {
    const people = await call('/api/employees', 200, user);
    assert.equal(people.find(p => p.id === person.id).salaryRate, ['HR', 'Admin'].includes(user.role) ? 100 : null);
    if (user !== admin) assert.deepEqual((await call('/api/users', 200, user)).map(x => x.id), [user.userId]);
  }
  console.log('PASS role restrictions on reads, writes, pay, approvals and hub negotiation');
  const viewer = users.Viewer;
  await call('/api/users/' + viewer.userId + '/role', 204, { method: 'PUT', token: admin.token, body: { role: 'ITStaff' } });
  await me(viewer.token, 401);
  await refresh(viewer.cookie, 401);
  const elevated = await login('Viewer');
  assert.equal(elevated.role, 'ITStaff');
  await call('/api/users/' + viewer.userId, 204, { method: 'DELETE', token: admin.token });
  await login('Viewer', 'fixture-pass', 401);
  await call('/api/users/' + viewer.userId + '/activate', 204, { method: 'POST', token: admin.token });
  await me(elevated.token, 401);
  await refresh(elevated.cookie, 401);
  await call('/api/users/' + users.HR.userId + '/password', 204, { method: 'PATCH', token: admin.token, body: { newPassword: 'updated-password' } });
  await me(users.HR.token, 401);
  await refresh(users.HR.cookie, 401);
  await call('/api/auth/logout', 204, { token: admin.token, cookie: admin.cookie, method: 'POST' });
  await me(restored.token, 401);
  await refresh(admin.cookie, 401);
  execFileSync(psql, ['-X', '-h', '127.0.0.1', '-p', port, '-U', 'placement_test', '-d', 'postgres', '-c',
    'UPDATE "LoginSessions" SET "IdleUntil" = now()'], { windowsHide: true, env: { ...process.env, PGPASSWORD: password } });
  await me(users.ITStaff.token, 401);
  await refresh(users.ITStaff.cookie, 401);
  console.log('PASS logout, account revocation, idle expiry. HTTP assertions:', count);
} finally {
  if (api.exitCode === null) { const exited = once(api, 'exit'); api.kill(); await exited; }
}
