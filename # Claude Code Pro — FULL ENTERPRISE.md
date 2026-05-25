# Claude Code Pro — FULL ENTERPRISE SYSTEM BLUEPRINT

This document defines the complete architecture for an enterprise-grade internal IT system:

* Tauri 2 Desktop UI
* ASP.NET Core Backend
* Rust Agent
* PostgreSQL Database
* SignalR Realtime Layer

---

# 1. HIGH-LEVEL SYSTEM ARCHITECTURE

```text
[Tauri UI]
   ↓ (SignalR + HTTPS)
[ASP.NET Core Backend]
   ↓
[PostgreSQL Database]
   ↓
[Rust Agent (Windows Service)]
```

---

# 2. CORE DESIGN PRINCIPLES

1. Backend is the single source of truth
2. Agent is execution-only (no business logic)
3. UI is state visualization only
4. All actions generate audit logs
5. Real-time updates via SignalR
6. Separation of static vs time-series data

---

# 3. TECH STACK FINAL

## Frontend (UI)

* Tauri 2
* React + Vite
* Tailwind CSS
* shadcn/ui
* TanStack Query
* Zustand

## Backend

* ASP.NET Core
* SignalR
* Clean Architecture
* EF Core + PostgreSQL

## Agent

* Rust (Windows Service)
* tokio async runtime
* sysinfo
* reqwest

## Database

* PostgreSQL (indexed, normalized)

---

# 4. IDENTITY SYSTEM

## Machines

* Primary Key: UUID
* Secondary Key: MAC Address (unique)

## Canvas System

* slotIndex: 0–X (visual only)
* NOT a database identity

---

# 5. MACHINE SYSTEM

## Machine Entity

```ts
Machine {
  id: UUID
  hostname: string
  os: string
  cpu: string
  ram: number
  ip: string
  mac: string
  status: "online" | "offline"
  assignedEmployeeId?: string
  slotIndex?: number
  containerType: "1:1" | "1:N"
}
```

---

# 6. AGENT (RUST) ARCHITECTURE

## Modules

### 1. System Collector

* OS info
* hardware info
* network info

### 2. Metrics Engine

* CPU usage
* RAM usage
* Disk usage
* Network stats

### 3. Command Listener

* receives backend commands
* executes safely

### 4. App Inventory Scanner

* installed applications
* periodic or on-demand

---

## Startup Payload

Sent once on connect:

* OS
* CPU
* RAM
* Baseboard
* MAC
* IP

---

## Metrics Interval

* CPU/RAM: 5s
* Disk/Network: 10s

---

# 7. BACKEND (ASP.NET CORE)

## Modules

### Auth Module

* JWT Authentication
* Role-based access control

### Machine Module

* registration
* heartbeat
* status tracking

### Task Module

* command execution
* lifecycle tracking

### Inventory Module

* peripherals management
* assignment tracking

### Canvas Module

* layout per floor/department

### Audit Module

* immutable logs

---

## SignalR Hubs

### MachineHub

* metrics stream
* online/offline status

### TaskHub

* task updates
* execution status

### CanvasHub

* drag/drop sync
* layout updates

---

# 8. REALTIME CONTRACTS (SIGNALR)

## From Agent → Backend

```json
{
  "type": "metrics",
  "machineId": "uuid",
  "cpu": 32,
  "ram": 68,
  "disk": 120,
  "netUp": 10,
  "netDown": 5
}
```

## Backend → Agent

```json
{
  "type": "command",
  "action": "shutdown",
  "payload": {}
}
```

---

# 9. TASK SYSTEM

## Flow

1. UI action (drag/drop or command)
2. Backend creates task
3. Task dispatched immediately
4. Agent executes
5. Result returned
6. Audit log stored

## Task States

* pending
* running
* completed
* failed

---

# 10. CANVAS SYSTEM (OFFICE LAYOUT)

## Structure

* per department
* per floor

## Features

* grid system
* snap-to-grid
* drag/drop enabled only in edit mode
* zoom/pan support (future)

## Container Types

### 1:1 Container

* fixed slot
* single machine

### 1:N Container

* dynamic slot system
* auto assignment

## Rule

Dragging a machine ALWAYS creates a task

---

# 11. UI ARCHITECTURE (TAURI)

## Providers

* ThemeProvider
* AuthProvider
* NotificationProvider
* TooltipProvider
* WebSocketProvider
* PermissionProvider
* LayoutPersistenceProvider

---

## Sidebar System

* Expanded mode
* Icon-only mode
* Auto-collapse
* Tooltip support in collapsed mode

---

## Pages

* Dashboard
* Machines (Canvas)
* Employees
* Inventory
* Tasks
* Audit Logs
* Settings

---

# 12. UI PERFORMANCE MODEL

## Optimistic UI

* drag/drop
* assignment changes

## Pessimistic UI

* shutdown
* remote desktop
* deletions

## Skeleton Loading

* machines
* dashboard
* tables

## Progressive Disclosure

* Level 1: summary
* Level 2: hover
* Level 3: modal
* Level 4: actions

## Deferred Loading

* load metrics after initial render
* lazy load heavy dialogs

---

# 13. DATABASE DESIGN (POSTGRES)

## machines

* id (UUID)
* hostname
* mac_address (unique)
* ip_address
* status

## machine_metrics

* id
* machine_id (indexed)
* cpu
* ram
* disk
* network
* timestamp (indexed)

## tasks

* id
* machine_id
* action
* status
* created_at

## employees

* id
* name
* department

## inventory

* id
* name
* type
* assigned_machine_id

## audit_logs

* id
* action
* user
* timestamp

## canvas_layouts

* id
* department
* floor
* layout_json

---

# 14. INDEXING STRATEGY

* machines(mac_address)
* machine_metrics(machine_id, timestamp)
* tasks(status)
* inventory(assigned_machine_id)
* audit_logs(timestamp)

---

# 15. SECURITY MODEL

* JWT authentication
* role-based access
* command signing
* audit logging
* session idle timeout

---

# 16. RDP / REMOTE DESKTOP

## Mode

* backend-controlled session
* secure token-based access

## Security

* time-limited session tokens
* admin-only access
* full audit trail

---

# 17. DEVELOPMENT PHASES

## Phase 1 (MVP)

* authentication
* machine registration
* metrics streaming

## Phase 2

* task system
* SignalR realtime

## Phase 3

* canvas system
* drag/drop UI

## Phase 4

* RDP
* inventory system
* audit system

---

# 18. CRITICAL RULES

* No direct DB access from frontend
* No business logic in UI
* Agent must not make decisions
* Backend controls all state transitions
* All actions must be logged

---

# END OF BLUEPRINT
