// Throttle: don't hit the API more than once per 5 seconds
let lastPoll = 0;

function getSettings() {
  return new Promise((resolve) =>
    chrome.storage.local.get(['apiUrl', 'token', 'machineId'], resolve)
  );
}

async function pollOnce() {
  const now = Date.now();
  if (now - lastPoll < 5000) return;
  lastPoll = now;

  const { apiUrl, token, machineId } = await getSettings();
  if (!apiUrl || !token || !machineId) return;

  let res;
  try {
    res = await fetch(`${apiUrl}/api/tasks?machineId=${machineId}&pageSize=20`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return; // network error — agent/server unreachable
  }

  if (res.status === 401) {
    // JWT expired — clear it so the popup shows the login form again
    chrome.storage.local.remove(['token']);
    return;
  }
  if (!res.ok) return;

  const { items = [] } = await res.json();

  for (const task of items) {
    if (task.action === 'getTabs' && task.status === 'Pending') {
      await fulfillGetTabs(apiUrl, token, task.id);
    }
  }
}

async function fulfillGetTabs(apiUrl, token, taskId) {
  const allTabs = await chrome.tabs.query({});
  const tabs = allTabs
    .filter((t) => t.url &&
      !t.url.startsWith('chrome://') &&
      !t.url.startsWith('chrome-extension://') &&
      !t.url.startsWith('about:') &&
      !t.url.startsWith('edge://'))
    .map((t) => ({ title: t.title ?? '', url: t.url ?? '' }));

  try {
    await fetch(`${apiUrl}/api/tasks/${taskId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status: 'completed',
        output: JSON.stringify({ tabCount: tabs.length, tabs }),
      }),
    });
  } catch {
    // Task stays Pending — will be retried on next poll
  }
}

// Wake up on tab lifecycle events and poll (throttled)
chrome.tabs.onActivated.addListener(() => pollOnce());
chrome.tabs.onCreated.addListener(() => pollOnce());
chrome.tabs.onRemoved.addListener(() => pollOnce());
chrome.tabs.onUpdated.addListener((_, info) => {
  if (info.status === 'complete') pollOnce();
});

// 1-minute alarm as fallback when Chrome is idle (no tab events)
chrome.alarms.create('poll', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'poll') pollOnce();
});

// Immediate poll triggered from popup
chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
  if (msg.type === 'POLL_NOW') {
    lastPoll = 0; // bypass throttle for manual trigger
    pollOnce().then(() => respond({ ok: true }));
    return true; // keep channel open for async response
  }
});

// Poll on startup / reinstall
chrome.runtime.onInstalled.addListener(() => pollOnce());
chrome.runtime.onStartup.addListener(() => pollOnce());
