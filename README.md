# Enterprise IT System

A full-stack enterprise IT management desktop application. Monitor machines in real time, manage employees and inventory, and place machines on an interactive floor-plan canvas.

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop UI | Tauri 2 + React 18 + Vite + TailwindCSS |
| Backend API | ASP.NET Core 9 (Clean Architecture, MediatR, EF Core) |
| Agent | Rust (Windows Service, raw WebSocket) |
| Database | PostgreSQL 16+ |
| Real-time | SignalR (UI ↔ API) + raw WebSocket (Agent ↔ API) |

---

## Prerequisites

Install the following before proceeding:

- **Node.js 20+** and **pnpm 9+** — https://pnpm.io/installation
- **Rust stable** — `rustup update stable` — https://rustup.rs
- **.NET 10 SDK** — https://dotnet.microsoft.com/download
- **PostgreSQL 16+** — running locally on port `5432`

Verify:
```powershell
node -v        # v20+
pnpm -v        # 9+
rustc --version
dotnet --version  # 9.x
```

---

## Setup

### 1. Clone the repository

```powershell
git clone https://github.com/Dencio15/enterprise-it-system.git
cd enterprise-it-system
```

### 2. Install JavaScript dependencies

```powershell
pnpm install
```

### 3. Configure the API environment

```powershell
copy .env.example apps\api\.env
```

Open `apps/api/.env` and fill in:

```env
DATABASE_URL=Host=localhost;Port=5432;Database=enterprise_it;Username=postgres;Password=postgres
JWT_SECRET=<generate a random 32+ character string>
CORS_ORIGIN=http://localhost:1420
```

### 4. Configure the Rust agent

```powershell
copy apps\agent\config.toml.example apps\agent\config.toml
```

The `machine_token` field is populated automatically on first run — leave it empty.

### 5. Restore .NET packages

```powershell
cd apps/api
dotnet restore
cd ../..
```

### 6. Initialize the database

Make sure PostgreSQL is running, then:

```powershell
.\scripts\init-db.ps1
```

This creates the `enterprise_it` database and runs all EF Core migrations. A default admin user is seeded on first API startup.

---

## Running (Development)

Open three terminals and start each service:

### Terminal 1 — Backend API

```powershell
cd apps/api/src/Api
dotnet run
# Listening on http://localhost:5064
```

### Terminal 2 — Desktop UI

```powershell
pnpm --filter desktop-ui dev
# Tauri window opens automatically
```

### Terminal 3 — Rust Agent

```powershell
cd apps/agent
cargo run
# Connects to ws://localhost:5064/ws/agent
```

Or start everything at once with the bootstrap script:

```powershell
.\bootstrap\start-all.ps1
```

---

## Default Credentials

| Field | Value |
|---|---|
| Username | `admin` |
| Password | `Admin@123` |

Login via the desktop app's login screen on first launch.

---

## Key URLs (dev)

| Service | URL |
|---|---|
| API | http://localhost:5064 |
| Swagger | http://localhost:5064/swagger |
| SignalR Hub | http://localhost:5064/hubs/machines |
| Vite dev server | http://localhost:1420 |

---

## Project Structure

```
enterprise-it-system/
├── apps/
│   ├── api/               # ASP.NET Core backend
│   │   └── src/
│   │       ├── Api/           # Controllers, WebSocket handler, SignalR hubs
│   │       ├── Application/   # MediatR commands/queries, DTOs, interfaces
│   │       ├── Domain/        # Entities, enums (no framework dependencies)
│   │       └── Infrastructure/# EF Core, repositories, services
│   ├── desktop-ui/        # Tauri 2 + React frontend
│   │   ├── src/
│   │   │   ├── features/      # Hooks, business components
│   │   │   ├── pages/         # Route-level page components
│   │   │   ├── store/         # Zustand client state
│   │   │   └── lib/           # API client, SignalR, utilities
│   │   └── src-tauri/         # Rust Tauri shell
│   └── agent/             # Rust Windows service agent
├── packages/
│   └── shared/            # TypeScript types shared across the workspace
├── docs/                  # Architecture docs and protocol specs
├── infrastructure/
│   └── postgres/          # schema.sql
├── bootstrap/             # PowerShell dev-start scripts
└── scripts/               # DB init and deploy scripts
```

---

## Database Migrations

To create a new migration after changing domain entities:

```powershell
cd apps/api
dotnet ef migrations add <MigrationName> `
  --project src/Infrastructure `
  --startup-project src/Api
dotnet ef database update
```

---

## Production Build

```powershell
# Desktop app (Tauri installer)
pnpm --filter desktop-ui build

# API
cd apps/api
dotnet publish -c Release

# Agent
cd apps/agent
cargo build --release
```
