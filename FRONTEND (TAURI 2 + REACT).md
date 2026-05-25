FRONTEND (TAURI 2 + REACT)

apps/desktop-ui/
│
├── src/
│   ├── app/
│   │   ├── providers/        # Theme, Auth, SignalR, Tooltip
│   │   ├── router/
│   │   └── layout/
│   │
│   ├── pages/
│   │   ├── dashboard/
│   │   ├── machines/
│   │   │   ├── canvas/
│   │   │   ├── kanban/
│   │   │   └── details/
│   │   ├── employees/
│   │   ├── inventory/
│   │   ├── tasks/
│   │   ├── audit-logs/
│   │   └── settings/
│   │
│   ├── components/
│   │   ├── ui/              # shadcn components
│   │   ├── sidebar/
│   │   ├── machine-card/
│   │   ├── canvas/
│   │   ├── dialogs/
│   │   └── hovercards/
│   │
│   ├── features/
│   │   ├── machines/
│   │   ├── tasks/
│   │   ├── inventory/
│   │   └── auth/
│   │
│   ├── store/              # Zustand stores
│   ├── hooks/
│   ├── lib/
│   │   ├── signalr/
│   │   ├── api-client/
│   │   └── tauri/
│   │
│   ├── styles/
│   └── main.tsx
│
├── src-tauri/
│   ├── src/
│   │   ├── main.rs
│   │   ├── commands.rs
│   │   ├── shell.rs        # shell plugin logic
│   │   └── system.rs
│   │
│   ├── tauri.conf.json
│   └── Cargo.toml
│
└── package.json