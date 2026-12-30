// Fake data for local testing. Needs Node 22+, the API running and the dev admin user.
//   node scripts/mock-data.mjs           adds the data, then plays the PCs until Ctrl+C
//   node scripts/mock-data.mjs --clean   removes everything it added (stop the first one before)
// The fake PCs answer Restart, Shutdown and remote access, but nothing on this computer is touched.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';

const API = process.env.API_URL ?? 'http://localhost:5064';
const DB = process.env.DB_NAME ?? 'enterprise_it';
if (!['localhost', '127.0.0.1'].includes(new URL(API).hostname)) throw new Error('Mock data is for a local API only.');

// Everything added carries one of these marks, and --clean deletes by them
const MAC = '02:4D:4F:43:4B:';
const MAIL = '@mock.example';
const SERIAL = 'MOCK-';

const COUNT = 30;
const OFFLINE = [5, 12, 19, 26];
const PENDING = [29, 30];
const BUSY = 4;            // over 90% CPU all the time: high CPU alert
const WARM = 11;           // 82 to 89% CPU: shown red, but no alert
const FULL_DISK = 9;       // 4% free: disk alert
const UNSTABLE = 8;        // drops off for 20 seconds every minute
const ALWAYS_FAILS = 3;    // reports every command as failed, refuses remote access

const pad = (n) => String(n).padStart(2, '0');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const between = (a, b) => Math.round(a + Math.random() * (b - a));

let token;
async function call(method, path, body) {
  const res = await fetch(`${API}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

/** For what the API has no endpoint for: old dates and deleting everything at once. */
function sql(statement) {
  const psql = [process.env.PSQL, `${homedir()}/pgsql-18/bin/psql.exe`, 'C:/Program Files/PostgreSQL/18/bin/psql.exe']
    .find((p) => p && existsSync(p)) ?? 'psql';
  const run = spawnSync(psql, ['-h', 'localhost', '-U', 'postgres', '-d', DB, '-v', 'ON_ERROR_STOP=1', '-1', '-q', '-c', statement],
    { env: { PGPASSWORD: 'postgres', ...process.env }, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`psql failed: ${run.stderr || run.error?.message}. Set PSQL to your psql path.`);
}

// [first, last, department, position, monthly pay]. Person n uses PC n; the last two have left.
const PEOPLE = [
  ['Ana', 'Reyes', 'IT', 'IT Support', 28000], ['Ben', 'Santos', 'IT', 'Network Admin', 38000], ['Carla', 'Lim', 'IT', 'Systems Admin', 42000],
  ['Dan', 'Cruz', 'Sales', 'Sales Agent', 22000], ['Ella', 'Tan', 'Sales', 'Sales Agent', 22000], ['Finn', 'Garcia', 'Sales', 'Team Lead', 35000],
  ['Gia', 'Mendoza', 'Support', 'Support Agent', 23000], ['Hugo', 'Ramos', 'Support', 'Support Agent', 23000], ['Iris', 'Torres', 'Support', 'Support Agent', 24000],
  ['Jon', 'Flores', 'Support', 'Team Lead', 34000], ['Kara', 'Diaz', 'HR', 'HR Officer', 30000], ['Leo', 'Castro', 'Finance', 'Accountant', 33000],
  ['Mia', 'Navarro', 'Sales', 'Sales Agent', 21000], ['Nico', 'Aquino', 'Sales', 'Sales Agent', 21500], ['Olive', 'Bautista', 'Support', 'Support Agent', 22500],
  ['Paolo', 'Villanueva', 'Support', 'Quality Analyst', 29000], ['Queenie', 'Salazar', 'HR', 'Recruiter', 27000], ['Rico', 'Pascual', 'Finance', 'Payroll Officer', 31000],
  ['Sofia', 'Dela Cruz', 'Marketing', 'Content Writer', 26000], ['Tomas', 'Ibarra', 'Marketing', 'Graphic Designer', 28500], ['Uma', 'Rosales', 'Marketing', 'Marketing Lead', 39000],
  ['Vince', 'Ocampo', 'Support', 'Support Agent', 22000], ['Wena', 'Magsaysay', 'Sales', 'Account Manager', 36000], ['Xander', 'Lopez', 'IT', 'Developer', 48000],
  ['Yna', 'Peralta', 'IT', 'Developer', 47000], ['Zed', 'Marquez', 'Operations', 'Operations Manager', 55000], ['Aira', 'Domingo', 'Operations', 'Office Assistant', 19000],
  ['Bong', 'Soriano', 'Operations', 'Maintenance', 18500], ['Cely', 'Rivera', 'Support', 'Support Agent', 22000], ['Dino', 'Manalo', 'Sales', 'Sales Agent', 21000],
];
const SUSPENDED = 12;
const LEFT = [29, 30];
// Sign-ins for trying out the limited roles
// [sign-in name, role, number of the person in PEOPLE]
const USERS = [['mock.staff', 'ITStaff', 1], ['mock.hr', 'HR', 11], ['mock.viewer', 'Viewer', 26], ['mock.agent', 'Agent', 7]];
const USER_PASSWORD = process.env.MOCK_PASSWORD ?? 'Mock@1234';

const ITEMS = [
  ...Array.from({ length: 8 }, () => ['Dell 24in Monitor', 'Monitor']), ...Array.from({ length: 5 }, () => ['Logitech H390 Headset', 'Headset']),
  ['HP LaserJet Printer', 'Printer'], ['TP-Link 24-port Switch', 'Network'], ['Ubiquiti Access Point', 'Network'], ['APC UPS 1500VA', 'Power'],
];

async function seed() {
  const [employees, inventory, before, users] = await Promise.all(['/employees', '/inventory', '/machines', '/users'].map((p) => call('GET', p)));

  const people = [];
  for (const [i, [firstName, lastName, department, position, salaryRate]] of PEOPLE.entries()) {
    const n = i + 1;
    const left = LEFT.includes(n);
    const lead = /Lead|Manager/.test(position);
    const body = {
      firstName, lastName, department, position, salaryRate, salaryType: 'monthly',
      email: `${firstName}.${lastName}${MAIL}`.toLowerCase().replace(/ /g, ''),
      role: lead ? 'manager' : n === 28 ? 'contractor' : 'employee',
      status: left ? 'inactive' : n === SUSPENDED ? 'suspended' : 'active',
      commissionRate: department === 'Sales' ? 5 : null,
      hireDate: `${2021 + (i % 5)}-${pad((i % 12) + 1)}-15`,
      terminationDate: left ? '2026-11-30' : null,
      notes: left ? 'Resigned' : n === SUSPENDED ? 'Suspended while a report is checked' : lead ? `Leads the ${department} team` : null,
      isActive: !left,
    };
    const known = employees.find((e) => e.email === body.email);
    const saved = known ?? await call('POST', '/employees', body);
    // Also after creating: only an update can set someone inactive
    await call('PUT', `/employees/${saved.id}`, body);
    people.push(saved.id);
  }
  for (const [username, role, person] of USERS) {
    if (!users.some((u) => u.username === username)) await call('POST', '/users', { username, email: `${username}${MAIL}`, password: USER_PASSWORD, role, employeeId: people[person - 1] });
  }

  const pcs = [];
  for (let n = 1; n <= COUNT; n++) {
    const mac = MAC + pad(n);
    const known = before.find((m) => m.macAddress === mac);
    if (known && PENDING.includes(n)) { pcs.push({ n, id: known.id }); continue; }
    // A known PC only gets a key again after a reset, like a reinstalled one
    if (known) await call('POST', `/machines/${known.id}/reset-key`);
    const r = await call('POST', '/agent/register', { mac, hostname: `MOCK-PC-${pad(n)}`, os: n % 4 ? 'Windows 11 Pro' : 'Windows 10 Pro', cpu: n % 3 ? 'Intel Core i5-12400' : 'AMD Ryzen 5 5600G', ram: n % 5 ? 16384 : 8192, ip: `10.20.0.${n}` });
    pcs.push({ n, id: r.machineId, token: r.machineToken });
    if (!known?.assignedEmployeeId && !LEFT.includes(n)) await call('PUT', `/machines/${r.machineId}/employee`, { employeeId: people[n - 1] });
  }

  for (const [i, [name, type]] of ITEMS.entries()) {
    const serialNumber = `${SERIAL}${pad(i + 1)}`;
    if (inventory.some((x) => x.serialNumber === serialNumber)) continue;
    const item = await call('POST', '/inventory', { name, type, serialNumber });
    if (i < 9) await call('PUT', `/inventory/${item.id}/machine`, { machineId: pcs[i].id });
  }

  if (!before.some((m) => m.macAddress.startsWith(MAC))) await place(pcs);

  const busy = pcs.find((p) => p.n === BUSY).id;
  const offline = pcs.filter((p) => OFFLINE.includes(p.n)).map((p) => `'${p.id}'`).join(',');
  sql(`update "Machines" set "Status" = 'Offline', "LastSeenAt" = now() - interval '10 minutes' - (random() * interval '5 days') where "Id" in (${offline});
    -- The CPU alert needs 10 busy minutes, so give that PC a past instead of making you wait
    delete from "MachineMetrics" where "MachineId" = '${busy}' and "RecordedAt" > now() - interval '15 minutes';
    insert into "MachineMetrics" ("MachineId", "CpuPct", "RamPct", "DiskGb", "DiskFreePct", "NetUpKbps", "NetDnKbps", "RecordedAt")
      select '${busy}', 92 + floor(random() * 8), 60, 200, 45, 20, 100, t from generate_series(now() - interval '12 minutes', now(), interval '5 seconds') t;`);
  return pcs;
}

/** Puts PCs on free desks the way the app does: an assign task that then gets completed. */
async function place(pcs) {
  const layouts = await call('GET', '/canvas');
  const queue = [...pcs];
  for (const [department, max] of [['Ground Floor', 22], ['Mezzanine', 5]]) {
    const layout = layouts.find((l) => l.department === department);
    if (!layout) { console.log(`No "${department}" plan, so no PCs placed there.`); continue; }
    const desks = JSON.parse(layout.layoutJson).rooms.flatMap((r) => r.slots).filter((s) => !s.machineId).slice(1, 1 + max);
    for (const [i, desk] of desks.entries()) {
      const pc = queue.shift();
      const task = await call('POST', `/machines/${pc.id}/tasks`, { action: 'assign', payload: JSON.stringify({ layoutId: layout.id, slotId: desk.id, machineId: pc.id, reason: 'Mock data' }) });
      // One assignment stays open so there is a pending task to try
      if (department !== 'Mezzanine' || i < desks.length - 1) await call('PATCH', `/tasks/${task.id}/status`, { status: 'completed', output: 'Placed by mock data' });
    }
  }
}

/** A pretend screen as a bitmap: a moving bar, and a square where the viewer's mouse is (red while pressed). */
function screen(mouse, tick) {
  const [w, h] = [480, 270];
  const file = Buffer.alloc(54 + w * h * 3, 60);
  file.fill(0, 0, 54);
  file.write('BM'); file.writeUInt32LE(file.length, 2); file.writeUInt32LE(54, 10); file.writeUInt32LE(40, 14);
  file.writeInt32LE(w, 18); file.writeInt32LE(-h, 22); file.writeUInt16LE(1, 26); file.writeUInt16LE(24, 28);
  const box = (x0, y0, size, bgr) => {
    for (let y = Math.max(0, y0); y < Math.min(h, y0 + size); y++) for (let x = Math.max(0, x0); x < Math.min(w, x0 + size); x++) file.set(bgr, 54 + (y * w + x) * 3);
  };
  box((tick * 6) % w, 20, 30, [200, 160, 60]);
  box(Math.round(mouse.x * w) - 5, Math.round(mouse.y * h) - 5, 10, mouse.pressed ? [40, 40, 230] : [230, 230, 230]);
  return file;
}

/** One fake agent: connects, sends numbers every 5 seconds, answers commands, reconnects. */
async function play(pc) {
  const [low, high] = pc.n === BUSY ? [92, 99] : pc.n === WARM ? [82, 89] : [3, 75];
  let cpu = low > 80 ? low : between(8, 45);
  let ram = between(35, 70);
  const disk = between(80, 400);
  const diskFreePct = pc.n === FULL_DISK ? 4 : between(20, 70);
  await sleep(between(0, 3000));
  for (;;) {
    let offFor = 5000;
    await new Promise((closed) => {
      const ws = new WebSocket(`${API.replace('http', 'ws')}/ws/agent?token=${encodeURIComponent(pc.token)}`);
      const send = (m) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m));
      const metrics = () => {
        cpu = Math.min(high, Math.max(low, cpu + between(-9, 9)));
        ram = Math.min(88, Math.max(25, ram + between(-3, 3)));
        send({ type: 'metrics', machineId: pc.id, cpuPct: cpu, ramPct: ram, diskGb: disk, diskFreePct, netUp: between(1, 400), netDown: between(5, 2500) });
      };
      let timer, beat, drop, remote;
      ws.onopen = () => {
        metrics();
        timer = setInterval(metrics, 5000);
        beat = setInterval(() => send({ type: 'heartbeat', machineId: pc.id }), 30000);
        if (pc.n === UNSTABLE) drop = setTimeout(() => { offFor = 20000; ws.close(); }, 40000);
      };
      ws.onmessage = ({ data }) => {
        const m = JSON.parse(data);
        if (m.type === 'remoteStart') {
          const allowed = pc.n !== ALWAYS_FAILS;
          console.log(`MOCK-PC-${pad(pc.n)}: ${m.user} asks to ${m.control ? 'control' : 'view'}: ${allowed ? 'allowed' : 'refused'} (pretend)`);
          remote = { id: m.sessionId, mouse: { x: 0.5, y: 0.5 }, tick: 0 };
          setTimeout(() => send({ type: 'remoteAnswer', sessionId: m.sessionId, allowed, reason: allowed ? null : 'The person at the PC refused.' }), 2000);
        } else if (m.type === 'remoteNext' && remote) {
          setTimeout(() => remote && ws.readyState === WebSocket.OPEN && ws.send(screen(remote.mouse, remote.tick++)), 100);
        } else if (m.type === 'remoteInput' && remote) {
          for (const e of m.events) {
            if (e.kind === 'move') Object.assign(remote.mouse, { x: e.x, y: e.y });
            else if (e.kind === 'down' || e.kind === 'up') remote.mouse.pressed = e.kind === 'down';
            else console.log(`MOCK-PC-${pad(pc.n)}: got ${e.kind} ${e.code ?? e.delta} ${e.down ?? ''}`);
          }
        } else if (m.type === 'remoteEnd') {
          remote = null;
          console.log(`MOCK-PC-${pad(pc.n)}: remote access ended`);
        }
        if (m.type !== 'command') return;
        const failed = pc.n === ALWAYS_FAILS;
        console.log(`MOCK-PC-${pad(pc.n)}: ${m.action} ${failed ? 'failed (on purpose)' : 'done (pretend)'}`);
        setTimeout(() => {
          send({ type: 'taskResult', taskId: m.taskId, status: failed ? 'failed' : 'completed', output: failed ? 'Mock failure: access denied' : `Mock ${m.action} done` });
          if (failed || !['restart', 'shutdown'].includes(m.action)) return;
          offFor = m.action === 'restart' ? 10000 : 60000;
          setTimeout(() => ws.close(), 500);
        }, 2000);
      };
      ws.onerror = () => {};
      ws.onclose = () => { clearInterval(timer); clearInterval(beat); clearTimeout(drop); closed(); };
    });
    await sleep(offFor);
  }
}

async function clean() {
  const mine = new Set((await call('GET', '/machines')).filter((m) => m.macAddress.startsWith(MAC)).map((m) => m.id));
  for (const layout of await call('GET', '/canvas')) {
    const plan = JSON.parse(layout.layoutJson);
    const slots = (plan.rooms ?? []).flatMap((r) => r.slots).filter((s) => mine.has(s.machineId?.replace(/^pending(-out)?:/, '')));
    if (slots.length === 0) continue;
    for (const slot of slots) {
      const task = await call('POST', '/machines/' + slot.machineId + '/tasks', {
        action: 'unassign', payload: JSON.stringify({ layoutId: layout.id, slotId: slot.id, reason: 'Removing mock data' }),
      });
      await call('PATCH', '/tasks/' + task.id + '/status', { status: 'completed' });
    }
  }
  sql(`
    delete from "Tasks" where "MachineId" in (select "Id" from "Machines" where "MacAddress" like '${MAC}%');
    delete from "Machines" where "MacAddress" like '${MAC}%';
    delete from "Inventory" where "SerialNumber" like '${SERIAL}%';
    delete from "Tickets" where "CreatedById" in (select "Id" from "Users" where "Username" in (${USERS.map(([name]) => `'${name}'`).join(',')}));
    delete from "Users" where "Username" in (${USERS.map(([name]) => `'${name}'`).join(',')});
    delete from employees where email like '%${MAIL}';`);
  console.log('Mock data removed. Audit log entries stay.');
}

({ token } = await call('POST', '/auth/login', { username: 'admin', password: process.env.ADMIN_PASSWORD ?? 'Admin@123' }));
if (process.argv.includes('--clean')) {
  await clean();
} else {
  const pcs = await seed();
  const online = pcs.filter((p) => p.token && !OFFLINE.includes(p.n) && !PENDING.includes(p.n));
  console.log(`Ready: ${COUNT} PCs (${online.length} online), ${PEOPLE.length} employees, ${ITEMS.length} inventory items. Ctrl+C to stop.`);
  online.forEach(play);
}
