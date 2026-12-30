# Enterprise IT System — Claude Code Guide

> Full architecture details: [docs/architecture.md](docs/architecture.md)

---

## MONOREPO LAYOUT

```
enterprise-it-system/
├── apps/
│   ├── api/               # ASP.NET Core backend (Clean Architecture)
│   ├── desktop-ui/        # Tauri 2 + React frontend
│   └── agent/             # Rust Windows Service
├── packages/
│   └── shared/            # TypeScript types + SignalR/API contracts
├── docs/                  # Architecture docs, ADRs, protocol specs
├── infrastructure/
│   └── postgres/          # schema.sql, migrations
├── bootstrap/             # PowerShell dev-start scripts
├── scripts/               # DB init, deploy scripts
├── docker-compose.yml
├── pnpm-workspace.yaml
└── CLAUDE.md
```

---

## PREREQUISITES

- Node.js 20+ and pnpm 9+
- Rust stable toolchain — `rustup update stable`
- .NET 10 SDK
- PostgreSQL 16+ (or Docker)

---

## DEVELOPMENT COMMANDS

### First-time setup
```powershell
pnpm install                                  # all JS/TS workspace deps
cd apps/api; dotnet restore                   # .NET packages
cd apps/agent; cargo build                    # Rust crates
```

### Start local database
```powershell
docker-compose up -d                          # Postgres on localhost:5432
./scripts/init-db.ps1                         # create schema + seed
```

### Run (dev mode)
```powershell
./bootstrap/start-all.ps1                     # starts all three services
# OR individually:
cd apps/api;        dotnet run                # backend  → http://localhost:5064
pnpm --filter desktop-ui dev                  # frontend → Tauri dev window
cd apps/agent;      cargo run                 # agent    (process, not service)
```

### Database migrations
```powershell
cd apps/api
dotnet ef migrations add <MigrationName> --project src/Infrastructure --startup-project src/Api
dotnet ef database update
```

### Tests
```powershell
pnpm --filter desktop-ui test                 # frontend unit tests
cd apps/api;   dotnet test                    # backend unit + integration
cd apps/agent; cargo test                     # agent unit tests
node scripts/check-api.mjs                    # API rules, only on a throwaway eit_tmp_* database (see the file)
node scripts/mock-data.mjs                    # fake PCs, people and users; --clean removes them
```

### Production build
```powershell
pnpm --filter desktop-ui build               # Tauri release bundle
cd apps/api;   dotnet publish -c Release
cd apps/agent; cargo build --release
```

---

## ENVIRONMENT VARIABLES

### `apps/api/.env` (copy from `.env.example`)
```
DATABASE_URL=Host=localhost;Database=enterprise_it;Username=postgres;Password=postgres
JWT_SECRET=<32+ char random string>
AGENT_WS_PORT=5001
CORS_ORIGIN=http://localhost:1420
```

### `apps/agent/config.toml`
```toml
api_url     = "https://localhost:5000"
ws_url      = "ws://localhost:5001/ws/agent"
machine_token = ""          # populated automatically on first registration
log_level   = "info"
```

---

## BACKEND LAYER RULES (ASP.NET CORE)

```
HTTP Request
  → Controller   (validate input, call handler, return HTTP response)
  → Application  (MediatR Command/Query handler, orchestrate, return Result<T>)
  → Domain       (entities, domain events, value objects — no EF, no HTTP)
  → Infrastructure (EF Core repos, SignalR, external services)
  → PostgreSQL
```

**Enforce these — never skip layers:**
- Controllers call MediatR `Send()` only — no service/repo calls from controllers
- Application handlers depend on `IRepository<T>` interfaces, never concrete EF types
- Domain entities have zero infrastructure or framework references
- SignalR hub methods only broadcast — no business logic inside hubs
- DTOs live in `Application/DTOs/` — never return Domain entities from controllers

---

## AGENT ↔ BACKEND PROTOCOL

The Rust agent uses **raw WebSocket** at `/ws/agent` — **not SignalR**.  
SignalR is used only for the UI ↔ backend connection.  
See full spec: [docs/agent-protocol.md](docs/agent-protocol.md)

### Agent → Backend
```json
{ "type": "metrics", "machineId": "uuid", "cpu": 32, "ram": 68, "disk": 120, "netUp": 10, "netDown": 5 }
{ "type": "heartbeat", "machineId": "uuid" }
{ "type": "startup", "mac": "...", "hostname": "...", "os": "...", "cpu": "...", "ram": 16384, "ip": "..." }
```

### Backend → Agent
```json
{ "type": "command", "taskId": "uuid", "action": "shutdown", "payload": {} }
{ "type": "ack", "taskId": "uuid" }
```

### Remote access (screen of a PC, local network only)
```
App → POST /api/machines/{id}/remote { control, connectionId }   Admin and ITStaff only
Backend → Agent   remoteStart { sessionId, user, control }       the agent asks the person at the PC, 30 seconds
Agent → Backend   remoteAnswer { sessionId, allowed, reason }
App → hub RemoteNext → Agent remoteNext → binary message (JPEG) → hub RemoteFrame   one picture per request
App → hub RemoteInput → Agent remoteInput { events }             only with control
Either side       remoteEnd / remoteEnded { sessionId, reason }
```
- Nothing is passed on before the person at the PC pressed OK, and a bar there stops it at any time. Do not add a way around that.
- The agent must run in the signed-in user's session. As a Windows service it has no screen and nobody sees the question.
- Pictures and keys are only encrypted when `api_url`/`ws_url` use `https`/`wss`. Use those outside a test network.
- Modelled on FluxDesk's behaviour. Its code is AGPL-3.0: do not copy from it.

### Agent registration (first boot, no auth required)
```
POST /api/agent/register
Body:  { mac, hostname, os, cpu, ram, ip }
Response: { machineToken, machineId }
```
A MAC address that is already registered is refused (400) until an admin uses "Reset agent key" on that PC.  
Agent writes `machineToken` to `config.toml`. All subsequent requests use `Authorization: Bearer <machineToken>`.

---

## ITEMS ON A PC

Monitors, mice and so on move through tasks (`attach`, `detach`): `POST /api/inventory/{id}/move`. The item changes PC only when the task is completed.
One PC takes 2 monitors and 1 mouse, keyboard, headset and webcam. The rule is `WorkstationKit.cs`; `kit.ts` in the app only shows it.

---

## DATABASE NOTES

### Metrics retention (critical — do not skip)
`machine_metrics` grows ~1.7M rows/day per 100 machines at 5-second intervals.  
A nightly backend `IHostedService` (`MetricsRetentionService`) must:
1. Aggregate rows older than 24h into `machine_metrics_1m` (1-minute averages)
2. Delete raw `machine_metrics` rows older than 24h
3. Delete `machine_metrics_1m` rows older than 7 days

### Canvas layout ownership
`slotIndex` is stored only inside `canvas_layouts.layout_json` — it is **not** a column on `machines`.  
Machine features never read canvas data. Canvas features never write to `machines`.

### Optimistic concurrency on canvas
`canvas_layouts.updated_at` is sent by the client with every save.  
Backend returns `409 Conflict` if it doesn't match — client must re-fetch and retry.

---

## CODING CONVENTIONS

### TypeScript (frontend + shared package)
- All shared types and contracts come from `packages/shared/` — never re-declare them in `desktop-ui`
- Server state → TanStack Query. Client/UI state → Zustand. Never mix them.
- `pages/` = route-level shell components (data wiring + layout). `features/` = hooks, business components, non-route logic.
- All API calls go through `lib/api-client/` — no raw `fetch()` elsewhere

### C# (backend)
- Use `FluentResults` `Result<T>` for Application layer returns — no exceptions for control flow
- EF Core entity configurations go in `Infrastructure/Persistence/Configurations/` — not in `AppDbContext.OnModelCreating`
- One command DTO and one query DTO per feature — they don't share shapes
- `AuditLog` writes happen inside Application handlers, not in controllers or infrastructure

### Rust (agent)
- `unwrap()` is banned outside of tests — use `?` or explicit error handling
- No blocking operations on the tokio runtime — use `tokio::task::spawn_blocking` for sync OS calls
- All command handlers must validate before executing
- Agent never decides anything — if a decision is needed, it queries the backend

---

## ROLES

`Admin` (everything; only Admin gets users, audit log, approving forms, removing PCs), `HR` (only employees, with pay), `ITStaff` (PCs, tasks, inventory, floor plans, forms, employees without pay), `Viewer` (reads what ITStaff sees), `Agent` (a person on the phones: only their own helpdesk tickets).
Every account belongs to one employee. That is not the Rust agent, which has a machine token and no role.
Every new endpoint needs a list from `Roles.cs`: `ItReaders`, `Editors`, `PeopleEditors` or `Admin`. A plain `[Authorize]` lets HR and Agent in too. The app's pages per role are in `lib/permissions.ts`. The role is read from the database on each request.

---

## CRITICAL RULES

1. No direct DB access from the frontend
2. No business logic in the UI or in the Rust agent
3. Backend owns all state transitions
4. Every state-changing action writes an audit log entry
5. Never `unwrap()` in Rust production code
6. Never expose Domain entities from API responses — always map to DTOs
7. Canvas layout data stays in `canvas_layouts` — never on the `machines` table
8. Agent communicates via raw WebSocket, not SignalR
