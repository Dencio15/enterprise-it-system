SHARED PACKAGE (CRITICAL)

packages/shared/
│
├── contracts/
│   └── models/
│       ├── machine.model.ts     # Machine, MachineStatus, ContainerType
│       ├── task.model.ts        # Task, TaskStatus, TaskAction
│       ├── user.model.ts        # User (no password fields)
│       ├── employee.model.ts
│       ├── inventory.model.ts
│       └── canvas.model.ts      # CanvasLayout, SlotDefinition (slotIndex lives here)
│
├── realtime/
│   └── signalr.types.ts         # SignalR hub event payloads (UI ↔ Backend)
│
├── events/
│   ├── agent.events.ts          # Agent WebSocket message shapes (agent ↔ backend)
│   ├── machine.events.ts
│   ├── task.events.ts
│   ├── system.events.ts
│   └── ui.events.ts
│
└── utils/
    ├── validation.ts
    └── constants.ts

# NOTES
# - This package is TypeScript only — consumed by desktop-ui and type-checked at build time
# - Rust agent does NOT import from here; agent Rust structs must manually mirror these shapes
# - The agent.events.ts file defines the wire format for raw WebSocket messages
# - signalr.types.ts defines the wire format for SignalR hub events to the UI
# - canvas.model.ts is the canonical home of SlotDefinition and slotIndex — nowhere else
# - Never import from packages/shared in backend C# code (it's TS only)
