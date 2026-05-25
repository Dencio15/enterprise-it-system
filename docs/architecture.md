# Enterprise IT System — Architecture

---

## 1. HIGH-LEVEL ARCHITECTURE

```
[Tauri 2 Desktop UI]
      ↕ SignalR (live updates) + HTTPS (REST)
[ASP.NET Core Backend]
      ↕ raw WebSocket (/ws/agent)
[Rust Agent (Windows Service)]

[ASP.NET Core Backend]
      ↕ EF Core
[PostgreSQL Database]
```

**Key distinction:** The UI uses SignalR. The Rust agent uses a raw WebSocket (`/ws/agent`). The backend bridges both internally.

---

## 2. CORE DESIGN PRINCIPLES

1. Backend is the single source of truth
2. Agent is execution-only — no business logic, no decisions
3. UI is state visualization only — no business logic
4. All state-changing actions generate audit logs
5. Real-time updates via SignalR (UI) and raw WebSocket (agent)
6. Separation of static data (machines table) vs time-series data (machine_metrics)

---

## 3. TECH STACK

| Layer     | Technology |
|-----------|------------|
| Frontend  | Tauri 2, React + Vite, Tailwind CSS, shadcn/ui, TanStack Query, Zustand |
| Backend   | ASP.NET Core 9, SignalR, MediatR, FluentResults, EF Core 9 |
| Agent     | Rust (stable), tokio, sysinfo, reqwest, tungstenite (raw WS) |
| Database  | PostgreSQL 16 |

---

## 4. IDENTITY SYSTEM

### Machines
- Primary key: UUID (backend-generated)
- Secondary key: MAC address (unique, used for agent registration/re-identification)

### Canvas
- `slotIndex` is a visual-only concept stored in `canvas_layouts.layout_json`
- `slotIndex` is NOT a column on the `machines` table

---

## 5. DATABASE SCHEMA

### `users`
```sql
id            UUID PRIMARY KEY DEFAULT gen_random_uuid()
username      VARCHAR(100) UNIQUE NOT NULL
email         VARCHAR(255) UNIQUE NOT NULL
password_hash VARCHAR(255) NOT NULL
is_active     BOOLEAN DEFAULT true
created_at    TIMESTAMPTZ DEFAULT now()
```
No roles in v1 — single admin tier. Add `role VARCHAR DEFAULT 'admin'` column in v2 if needed.

### `machines`
```sql
id              UUID PRIMARY KEY DEFAULT gen_random_uuid()
hostname        VARCHAR(255) NOT NULL
mac_address     VARCHAR(17) UNIQUE NOT NULL
ip_address      INET
os              VARCHAR(255)
cpu             VARCHAR(255)
ram_mb          INTEGER
status          VARCHAR(20) DEFAULT 'offline'   -- online | offline | pending
assigned_employee_id UUID REFERENCES employees(id)
container_type  VARCHAR(10) DEFAULT '1:1'       -- 1:1 | 1:N
registered_at   TIMESTAMPTZ DEFAULT now()
last_seen_at    TIMESTAMPTZ
```

### `machine_metrics` (raw, retained 24h)
```sql
id          BIGSERIAL PRIMARY KEY
machine_id  UUID NOT NULL REFERENCES machines(id) ON DELETE CASCADE
cpu_pct     SMALLINT
ram_pct     SMALLINT
disk_gb     SMALLINT
net_up_kbps INTEGER
net_dn_kbps INTEGER
recorded_at TIMESTAMPTZ DEFAULT now()
```

### `machine_metrics_1m` (downsampled, retained 7 days)
```sql
id          BIGSERIAL PRIMARY KEY
machine_id  UUID NOT NULL REFERENCES machines(id) ON DELETE CASCADE
cpu_pct     SMALLINT
ram_pct     SMALLINT
disk_gb     SMALLINT
net_up_kbps INTEGER
net_dn_kbps INTEGER
bucket_at   TIMESTAMPTZ    -- truncated to 1-minute boundary
```

### `employees`
```sql
id          UUID PRIMARY KEY DEFAULT gen_random_uuid()
name        VARCHAR(255) NOT NULL
department  VARCHAR(100)
email       VARCHAR(255)
created_at  TIMESTAMPTZ DEFAULT now()
```

### `tasks`
```sql
id          UUID PRIMARY KEY DEFAULT gen_random_uuid()
machine_id  UUID NOT NULL REFERENCES machines(id)
action      VARCHAR(100) NOT NULL
status      VARCHAR(20) DEFAULT 'pending'    -- pending | running | completed | failed
payload     JSONB
created_by  UUID REFERENCES users(id)
created_at  TIMESTAMPTZ DEFAULT now()
updated_at  TIMESTAMPTZ DEFAULT now()
```

### `inventory`
```sql
id                   UUID PRIMARY KEY DEFAULT gen_random_uuid()
name                 VARCHAR(255) NOT NULL
type                 VARCHAR(100)
serial_number        VARCHAR(255)
assigned_machine_id  UUID REFERENCES machines(id)
assigned_at          TIMESTAMPTZ
```

### `canvas_layouts`
```sql
id          UUID PRIMARY KEY DEFAULT gen_random_uuid()
department  VARCHAR(100) NOT NULL
floor       INTEGER NOT NULL
layout_json JSONB NOT NULL DEFAULT '{}'
updated_at  TIMESTAMPTZ DEFAULT now()
UNIQUE (department, floor)
```
`layout_json` holds slot positions, container definitions, and `slotIndex` values. The `updated_at` field is used for optimistic concurrency — clients must send their version; backend rejects with 409 if it doesn't match.

### `audit_logs`
```sql
id          BIGSERIAL PRIMARY KEY
action      VARCHAR(255) NOT NULL
entity_type VARCHAR(100)
entity_id   UUID
user_id     UUID REFERENCES users(id)
details     JSONB
performed_at TIMESTAMPTZ DEFAULT now()
```

---

## 6. INDEXING STRATEGY

```sql
CREATE UNIQUE INDEX idx_machines_mac         ON machines(mac_address);
CREATE INDEX         idx_metrics_machine_ts  ON machine_metrics(machine_id, recorded_at DESC);
CREATE INDEX         idx_metrics1m_machine   ON machine_metrics_1m(machine_id, bucket_at DESC);
CREATE INDEX         idx_tasks_status        ON tasks(status);
CREATE INDEX         idx_tasks_machine       ON tasks(machine_id);
CREATE INDEX         idx_inventory_machine   ON inventory(assigned_machine_id);
CREATE INDEX         idx_audit_ts            ON audit_logs(performed_at DESC);
CREATE INDEX         idx_audit_entity        ON audit_logs(entity_type, entity_id);
```

---

## 7. METRICS RETENTION POLICY

At 5-second intervals, 100 machines generate ~1.7M rows/day.

**Nightly retention job** (`MetricsRetentionService` — backend `IHostedService`):
1. Aggregate `machine_metrics` rows older than 24h into `machine_metrics_1m` (1-minute AVG per machine)
2. Delete raw rows older than 24h from `machine_metrics`
3. Delete rows older than 7 days from `machine_metrics_1m`

---

## 8. AGENT ARCHITECTURE

### Modules

| Module | File | Responsibility |
|--------|------|----------------|
| System Collector | `core/system_info.rs` | OS, hardware, baseboard, MAC |
| Metrics Engine | `core/metrics.rs` | CPU %, RAM %, disk GB, net KB/s |
| Heartbeat | `core/heartbeat.rs` | periodic ping to backend |
| Inventory Scanner | `core/inventory_scan.rs` | installed apps, on-demand |
| WebSocket Client | `network/agent_ws_client.rs` | raw WS connection to `/ws/agent` |
| API Client | `network/api_client.rs` | REST calls (registration, task results) |
| Command Handler | `commands/handler.rs` | dispatch backend commands |

### Registration flow (first boot)

```
Agent starts
  → reads config.toml
  → if machine_token is empty:
      POST /api/agent/register { mac, hostname, os, cpu, ram, ip }
      → backend creates machine (status=pending), returns machineToken
      → agent writes machineToken to config.toml
  → connect WebSocket with Bearer token
  → send startup payload
  → begin metrics loop
```

### Metrics intervals
- CPU / RAM: every 5 seconds
- Disk / Network: every 10 seconds

### Startup payload (sent once on WS connect)
```json
{ "type": "startup", "mac": "...", "hostname": "...", "os": "...", "cpu": "...", "ram": 16384, "ip": "..." }
```

---

## 9. BACKEND MODULES (ASP.NET CORE)

Clean Architecture layers: `Api` → `Application` → `Domain` ← `Infrastructure`

### Features (Application layer)
- `Auth/` — JWT login, token refresh, password hashing
- `Machines/` — registration, heartbeat, status tracking
- `Tasks/` — create, dispatch, track lifecycle
- `Inventory/` — peripheral CRUD, assignment
- `Canvas/` — layout read/write, optimistic concurrency
- `Employees/` — CRUD
- `Audit/` — immutable log writes (called from other features, never directly from API)
- `Metrics/` — ingest from agent, retention job

### SignalR Hubs (UI ↔ Backend)
- `MachineHub` — metrics stream, online/offline status
- `TaskHub` — task status updates
- `CanvasHub` — layout sync for concurrent editors

### Agent WebSocket endpoint
- `GET /ws/agent` — upgrade to WebSocket, authenticated by `machineToken`
- Backend receives metrics/heartbeat/startup messages and bridges to SignalR for UI consumers

---

## 10. REALTIME CONTRACTS

See [signalr-contracts.md](signalr-contracts.md) for full event list.

### Agent → Backend (raw WebSocket)
```json
{ "type": "metrics",   "machineId": "uuid", "cpu": 32, "ram": 68, "disk": 120, "netUp": 10, "netDown": 5 }
{ "type": "heartbeat", "machineId": "uuid" }
{ "type": "startup",   "mac": "...", "hostname": "...", "os": "...", "cpu": "...", "ram": 16384, "ip": "..." }
{ "type": "taskResult","taskId": "uuid", "status": "completed", "output": "..." }
```

### Backend → Agent (raw WebSocket)
```json
{ "type": "command", "taskId": "uuid", "action": "shutdown",        "payload": {} }
{ "type": "command", "taskId": "uuid", "action": "restart",         "payload": {} }
{ "type": "command", "taskId": "uuid", "action": "get_inventory",   "payload": {} }
{ "type": "command", "taskId": "uuid", "action": "open_rdp_session","payload": { "token": "..." } }
```

### Backend → UI (SignalR)
```json
{ "event": "MachineStatusChanged", "machineId": "uuid", "status": "online" }
{ "event": "MetricsUpdated",       "machineId": "uuid", "cpu": 32, "ram": 68 }
{ "event": "TaskUpdated",          "taskId": "uuid", "status": "completed" }
{ "event": "CanvasLayoutChanged",  "department": "...", "floor": 1, "layout": {...} }
```

---

## 11. TASK SYSTEM

### Flow
1. UI action (button click or canvas drag/drop) → API call
2. Backend creates `Task` record (status: `pending`)
3. Backend sends command to agent via WebSocket
4. Agent executes command
5. Agent sends `taskResult` back
6. Backend updates task status, writes audit log
7. Backend broadcasts `TaskUpdated` to UI via SignalR

### Task states
`pending` → `running` → `completed` / `failed`

---

## 12. CANVAS SYSTEM

### Structure
- One canvas per (department, floor) pair
- Stored as `canvas_layouts.layout_json` (JSONB)

### Container types
- **1:1** — one slot, one fixed machine
- **1:N** — dynamic slots, auto-assigned machines

### Rules
- Dragging a machine to a new slot always creates a Task (type: `reassign`)
- `slotIndex` lives only in `layout_json` — never on the `machines` table
- All layout saves use optimistic concurrency via `updated_at`

### Concurrent editing
Two admins editing simultaneously: last-write wins unless `updated_at` is stale. On 409, client re-fetches and retries.

---

## 13. RDP / REMOTE DESKTOP

### Implementation
1. Admin clicks "Remote Desktop" on a machine
2. Backend validates admin permission, generates a time-limited token (10 min TTL, stored in cache)
3. Backend builds an `.rdp` file payload (target IP, credentials hint, session settings)
4. Tauri shell plugin spawns `mstsc.exe` with the `.rdp` file or `/v:<ip>` flag
5. Audit log is written at step 2 (who, which machine, timestamp, token ID)

This avoids a WebSocket RDP proxy. The connection is machine-to-machine after step 4; audit coverage comes from the token issuance log.

---

## 14. UI ARCHITECTURE (TAURI 2 + REACT)

### Provider stack (outermost to innermost)
`ThemeProvider` → `AuthProvider` → `WebSocketProvider` → `PermissionProvider` → `NotificationProvider` → `TooltipProvider` → `LayoutPersistenceProvider`

### State management
- Server state: TanStack Query (machines, tasks, employees, inventory, audit logs)
- UI/client state: Zustand (sidebar mode, canvas edit mode, selected machine)
- Real-time updates: SignalR events invalidate relevant TanStack Query keys

### Pages
`/dashboard`, `/machines` (canvas + kanban + detail), `/employees`, `/inventory`, `/tasks`, `/audit-logs`, `/settings`

---

## 15. UI PERFORMANCE MODEL

| Pattern | Where used |
|---------|-----------|
| Optimistic UI | Canvas drag/drop, assignment changes |
| Pessimistic UI | Shutdown, remote desktop, deletions |
| Skeleton loading | Machines, dashboard, all tables |
| Progressive disclosure | Level 1: card summary → Level 2: hover → Level 3: modal → Level 4: actions |
| Deferred loading | Metrics load after initial render; heavy dialogs lazy-loaded |

---

## 16. SECURITY MODEL

- JWT authentication for UI users (stored in memory, not localStorage)
- `machineToken` for agent authentication (long-lived, scoped to one MAC address)
- Role-based access planned for v2; v1 is single admin tier
- Command signing planned: backend signs commands, agent verifies before executing
- Session idle timeout: 30 minutes
- Full audit trail on all state-changing actions
- RDP sessions: time-limited tokens (10 min), admin-only, fully audited

---

## 17. DEVELOPMENT PHASES

| Phase | Deliverables |
|-------|-------------|
| Phase 1 (MVP) | User auth, machine registration, agent WS connection, metrics streaming |
| Phase 2 | Task system, SignalR realtime to UI, task lifecycle |
| Phase 3 | Canvas system, drag/drop UI, layout persistence |
| Phase 4 | RDP, inventory system, audit log UI, metrics retention job |
