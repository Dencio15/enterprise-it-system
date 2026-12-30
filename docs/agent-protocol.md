# Agent registration and presence protocol

[Deployment and isolated tests](agent-rollout.md)

## Registration

POST /api/agent/register accepts JSON with mac, hostname, os, cpu, ram (MiB), ip and optional enrollmentKey. The Rust client generates 32 random bytes as 64 hex characters and saves them locally before sending. This key is confidential. Never include it, the response token or the Authorization header in diagnostics.

The response contains machineId, machineToken and isNew. Expect 201 for first registration, 200 for an authorized re-enrollment or matching enrollment retry. A different key for a registered MAC is refused. A timeout or 409 can be retried with the saved key. The server normalizes unicast MACs to uppercase colon notation. Identity comes from the token lookup, never a claimed machineId.

## WebSocket

Upgrade /ws/agent with Authorization Bearer and X-Agent-Mac. An unknown or reset token returns 401. A mismatched header returns 403. The most recent accepted socket supersedes an earlier connection for that machine.

| Direction | type | Fields |
|---|---|---|
| Agent to API | startup | hostname, mac, os, cpu (model text), ram (MiB), ip |
| Agent to API | heartbeat | no additional fields required |
| API to agent | heartbeatAck | machineId, sent after persistence |
| Agent to API | metrics | cpuPct, ramPct, diskGb (total GiB), diskFreePct (lowest fixed drive, nullable), netUp, netDown (KiB/s) |
| Agent to API | taskResult | taskId, status, output |

Metrics and heartbeat are separate. A sample cannot extend the heartbeat deadline. Startup is repeated on reconnect. MachineStatusChanged includes status and machineId, with lastSeenAt when present. Startup includes inventoryChanged so the UI refetches hardware details. MetricsUpdated is sent to subscribed machine groups.

The older architecture overview uses abbreviated example fields. The table above follows AgentMessage.cs and the current Rust serializer.
