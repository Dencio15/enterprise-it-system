# Agent rollout and testing

## Rollout

1. Keep the existing Phase 2 migration. Phase 3 adds no database columns. EF now compares the original machine token when updating the machine. Review any existing duplicate MAC variants or placeholder addresses before rollout. This release does not merge or repair historical records.
2. Deploy the API first, then UI and agent. Use one API instance for agent sockets. The registry and startup status reconciliation are process-local. Forward WebSocket upgrades, the Authorization and X-Agent-Mac headers, and use HTTPS/WSS outside isolated development. Keep idle proxy timeouts above the heartbeat interval. Legacy query-token clients are still accepted. Keep credentials out of logs.
3. Build from apps/agent with cargo build --release --locked. The Windows configuration uses rustc's bundled rust-lld.exe and the Windows SDK and MSVC library directories in .cargo/config.toml. Adjust those directories for a different SDK installation. Run in the interactive Windows session if using consent-based remote access.
4. Copy config.toml.example to a writable config.toml beside the executable. Protect that directory for the intended Windows account. Set api_url and ws_url to the same backend. Never clone a populated config between PCs. An existing agent with several adapters should set machine_mac to its registered MAC before upgrading. New registrations pin the selected adapter. A missing pinned adapter requires investigation, not a new identity.
5. Enrollment saves a random enrollment_key before posting so a lost response can be retried. Treat it like machine_token. A normal restart reuses the assigned key. For a reinstall, stop the old agent, use Admin → Reset agent key, then clear machine_token and enrollment_key on that PC and restart. The previous connection is terminated. Only reset when the intended machine is ready to enroll, since the registration endpoint accepts first enrollment without a user login.

## Expected behavior

Registration produces Pending. An authenticated socket makes the PC Online. Startup refreshes hostname, OS, CPU, RAM and IP. The MAC stays fixed. Hardware inventory refreshes on connection, separate from user-maintained asset assignments. The default agent sends metrics every 5 seconds and heartbeats every 30 seconds. The API acknowledges a persisted heartbeat. The agent reconnects after 75 seconds without acknowledgement. The server closes silent connections after 90 seconds by default (Agent:HeartbeatTimeoutSeconds). Traffic other than heartbeats does not reset that deadline. Orphaned online rows are checked every 30 seconds after 90 seconds of staleness.

## Isolated verification

From apps/agent run cargo test --locked and cargo build --locked. From the repository root run the following in PowerShell with .NET 10, restored API packages, PostgreSQL tools and Node 24 available. Supply -PgBin and -Dotnet if needed.

~~~powershell
.\apps\api\tests\PlacementChecks\run.ps1 -AgentExe (Resolve-Path .\apps\agent\target\debug\agent.exe).Path
~~~

The harness creates disposable PostgreSQL and API processes on loopback, copies the agent beside a temporary config, and tests inventory, heartbeat, reconnect and restart. It sends no machine commands. The real agent reports local hardware to the disposable database. The test uses a six-second server timeout and one-second agent intervals. On staging also verify dashboard, list and floor-plan status and free disk values, then repeat with production TLS and proxy settings.
