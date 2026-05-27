const $ = (id) => document.getElementById(id);

// ── helpers ──────────────────────────────────────────────────────────────────

function showView(name) {
  ['view-login', 'view-machine', 'view-connected'].forEach((id) => {
    $(id).style.display = id === name ? 'block' : 'none';
  });
}

function setConnectedDot(on) {
  const dot = $('header-dot');
  dot.classList.toggle('connected', on);
}

function showError(containerId, msg) {
  const el = $(containerId);
  el.textContent = msg;
  el.style.display = msg ? 'block' : 'none';
}

function setLoading(btn, loading, text = btn.dataset.label) {
  if (!btn.dataset.label) btn.dataset.label = btn.textContent;
  btn.disabled = loading;
  btn.innerHTML = loading
    ? '<span class="spinner"></span>'
    : (text || btn.dataset.label);
}

async function apiPost(url, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

async function apiGet(url, token) {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ── init ─────────────────────────────────────────────────────────────────────

async function init() {
  const { apiUrl, token, machineId, machineHostname, username } =
    await new Promise((r) => chrome.storage.local.get(
      ['apiUrl', 'token', 'machineId', 'machineHostname', 'username'], r
    ));

  if (token && machineId) {
    $('status-machine').textContent = machineHostname ?? machineId;
    $('status-user').textContent = username ?? '—';
    setConnectedDot(true);
    showView('view-connected');
    return;
  }

  if (token && !machineId) {
    // Logged in but no machine selected yet
    setConnectedDot(false);
    showView('view-machine');
    loadMachines(apiUrl, token);
    return;
  }

  // Pre-fill saved API URL
  if (apiUrl) $('input-api-url').value = apiUrl;
  setConnectedDot(false);
  showView('view-login');
}

// ── login ─────────────────────────────────────────────────────────────────────

$('btn-login').addEventListener('click', async () => {
  const apiUrl   = $('input-api-url').value.trim().replace(/\/$/, '');
  const username = $('input-username').value.trim();
  const password = $('input-password').value;

  if (!apiUrl || !username || !password) {
    showError('login-error', 'All fields are required.');
    return;
  }

  setLoading($('btn-login'), true);
  showError('login-error', '');

  try {
    const { token } = await apiPost(`${apiUrl}/api/auth/login`, { username, password });
    await chrome.storage.local.set({ apiUrl, token, username });
    showView('view-machine');
    loadMachines(apiUrl, token);
  } catch (err) {
    showError('login-error', err.message || 'Login failed.');
  } finally {
    setLoading($('btn-login'), false, 'Connect');
  }
});

// ── machine selection ─────────────────────────────────────────────────────────

async function loadMachines(apiUrl, token) {
  const sel = $('select-machine');
  sel.innerHTML = '<option value="">Loading…</option>';
  sel.disabled = true;

  try {
    const machines = await apiGet(`${apiUrl}/api/machines`, token);
    sel.innerHTML = '<option value="">— choose machine —</option>';
    machines.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = `${m.hostname} (${m.ipAddress ?? m.macAddress})`;
      sel.appendChild(opt);
    });
    sel.disabled = false;
  } catch {
    showError('machine-error', 'Failed to load machines. Check API URL.');
  }
}

$('btn-save-machine').addEventListener('click', async () => {
  const sel = $('select-machine');
  const machineId = sel.value;
  if (!machineId) {
    showError('machine-error', 'Please select a machine.');
    return;
  }
  const machineHostname = sel.options[sel.selectedIndex].text;
  await chrome.storage.local.set({ machineId, machineHostname });

  // Wake the background worker to start polling immediately
  chrome.runtime.sendMessage({ type: 'POLL_NOW' });

  const { username } = await new Promise((r) => chrome.storage.local.get(['username'], r));
  $('status-machine').textContent = machineHostname;
  $('status-user').textContent = username ?? '—';
  setConnectedDot(true);
  showView('view-connected');
});

$('btn-back-to-login').addEventListener('click', async () => {
  await chrome.storage.local.remove(['token', 'machineId', 'machineHostname', 'username']);
  setConnectedDot(false);
  showView('view-login');
});

// ── connected actions ─────────────────────────────────────────────────────────

$('btn-poll-now').addEventListener('click', () => {
  setLoading($('btn-poll-now'), true);
  chrome.runtime.sendMessage({ type: 'POLL_NOW' }, () => {
    setLoading($('btn-poll-now'), false, 'Poll now');
  });
});

$('btn-disconnect').addEventListener('click', async () => {
  await chrome.storage.local.remove(['token', 'machineId', 'machineHostname', 'username']);
  setConnectedDot(false);
  showView('view-login');
});

// ── boot ─────────────────────────────────────────────────────────────────────

init();
