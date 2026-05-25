BACKEND (ASP.NET CORE)

apps/api/
│
├── src/
│   ├── Api/
│   │   ├── Controllers/
│   │   │   ├── AuthController.cs
│   │   │   ├── MachinesController.cs
│   │   │   ├── TasksController.cs
│   │   │   ├── EmployeesController.cs
│   │   │   ├── InventoryController.cs
│   │   │   ├── CanvasController.cs
│   │   │   └── AuditController.cs
│   │   │
│   │   ├── Hubs/
│   │   │   ├── MachineHub.cs
│   │   │   ├── TaskHub.cs
│   │   │   └── CanvasHub.cs
│   │   │
│   │   ├── WebSockets/
│   │   │   └── AgentWebSocketHandler.cs   # raw WS for Rust agents
│   │   │
│   │   └── Middleware/
│   │       ├── AuthMiddleware.cs
│   │       └── ExceptionMiddleware.cs
│   │
│   ├── Application/
│   │   ├── Features/
│   │   │   ├── Auth/               # Login, token refresh, password hash
│   │   │   ├── Machines/           # Registration, heartbeat, status
│   │   │   ├── Tasks/              # Create, dispatch, lifecycle tracking
│   │   │   ├── Inventory/          # Peripheral CRUD, assignment
│   │   │   ├── Canvas/             # Layout read/write, optimistic concurrency
│   │   │   ├── Employees/          # Employee CRUD
│   │   │   ├── Audit/              # Immutable log writes (called by other features)
│   │   │   └── Metrics/            # Ingest from agent, retention job
│   │   │
│   │   ├── DTOs/
│   │   ├── Interfaces/
│   │   └── Common/
│   │       └── MetricsRetentionService.cs   # IHostedService — nightly downsample + prune
│   │
│   ├── Domain/
│   │   ├── Entities/
│   │   │   ├── User.cs
│   │   │   ├── Machine.cs
│   │   │   ├── MachineMetric.cs
│   │   │   ├── Task.cs
│   │   │   ├── Employee.cs
│   │   │   ├── Inventory.cs
│   │   │   ├── CanvasLayout.cs
│   │   │   └── AuditLog.cs
│   │   │
│   │   ├── Enums/
│   │   │   ├── MachineStatus.cs     # Online | Offline | Pending
│   │   │   └── TaskStatus.cs        # Pending | Running | Completed | Failed
│   │   │
│   │   └── Events/
│   │
│   ├── Infrastructure/
│   │   ├── Persistence/
│   │   │   ├── AppDbContext.cs
│   │   │   └── Configurations/      # One IEntityTypeConfiguration<T> per entity
│   │   │
│   │   ├── Repositories/
│   │   ├── Services/
│   │   │   └── JwtTokenService.cs
│   │   │
│   │   └── SignalR/
│   │       └── SignalRNotificationService.cs
│   │
│   └── Program.cs
│
├── tests/
│   ├── Unit/
│   └── Integration/
│
└── api.csproj
