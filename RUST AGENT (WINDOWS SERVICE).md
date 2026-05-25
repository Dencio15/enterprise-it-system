RUST AGENT (WINDOWS SERVICE)

apps/agent/
│
├── src/
│   ├── main.rs
│   ├── service.rs          # windows-service integration
│   ├── config.rs           # reads config.toml
│   │
│   ├── core/
│   │   ├── system_info.rs  # OS, CPU, RAM, baseboard, MAC
│   │   ├── metrics.rs      # CPU %, RAM %, disk GB, net KB/s
│   │   ├── inventory_scan.rs
│   │   └── heartbeat.rs
│   │
│   ├── network/
│   │   ├── agent_ws_client.rs   # raw WebSocket to /ws/agent (NOT SignalR)
│   │   ├── api_client.rs        # REST calls (registration, task results)
│   │   └── registration.rs      # first-boot registration flow
│   │
│   ├── commands/
│   │   ├── handler.rs      # dispatch incoming backend commands
│   │   ├── shutdown.rs
│   │   ├── restart.rs
│   │   ├── rdp.rs          # spawns mstsc.exe with time-limited token
│   │   └── logs.rs
│   │
│   ├── security/
│   │   ├── token.rs        # read/write machineToken from config.toml
│   │   └── verify.rs       # verify command signatures from backend
│   │
│   └── utils/
│       ├── logger.rs
│       └── time.rs
│
├── installer/              # Windows Service installer
│   ├── build.rs            # cargo-wix build script
│   └── main.wxs            # WiX installer definition
│
├── config.toml.example     # template — copy to config.toml on deploy
├── Cargo.toml
└── build.rs

# NOTES
# - agent_ws_client.rs uses tungstenite for raw WebSocket (not a SignalR crate)
# - All command handlers validate input before executing (never trust payload blindly)
# - unwrap() is forbidden outside of tests — use ? or explicit match
# - No blocking calls on tokio runtime — use tokio::task::spawn_blocking for OS calls
# - machineToken is written to config.toml on first successful registration
