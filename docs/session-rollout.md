# Session rollout

Use the current four-role policy in CLAUDE.md. Admin has full access, HR has employee access including pay, ITStaff manages operations without pay, and Viewer reads operations without pay. All roles may manage their own profile and password. A role change requires signing in again.

## Deploy together

1. Back up PostgreSQL. Apply EF migration 20261230000100_LoginSessions from apps/api using the configured production connection. The migration creates a session table, indexes and an account-change trigger. Use the Infrastructure project and Api startup project. Verify the migration appears in __EFMigrationsHistory. The standalone schema.sql is insufficient.
2. Configure the API with the intended JWT key, issuer and audience. Keep the 60-minute access-token lifetime unless explicitly changing policy. Persist the ASP.NET Core Data Protection key ring across deployments and share it among replicas with the EnterpriseIT application name. Do not share keys with test environments.
3. Serve the API over HTTPS and ensure Request.IsHttps reflects the trusted external scheme. Configure only exact trusted frontend origins in Cors:Origins. Cross-site refresh requires the WebView or browser to accept the Secure HttpOnly cookie. Same-site development uses the Vite proxy. The packaged localhost client requests a Secure cross-site cookie. Validate WebView2 policy on target machines. Non-loopback plain HTTP is not a supported cross-site persistence configuration.
4. Replace all old API instances and deploy the matching UI. Older JWTs lack server sessions and require sign-in again. Old clients cannot renew. Do not mix API versions during rollout.
5. Verify sign-in, reload, desktop relaunch, account change, logout and a revoked SignalR connection on staging before rollout. Roll back the application versions together. Removing the migration deletes login sessions.

## Behavior

- Access JWTs stay in memory. A protected cookie scoped to /api/auth restores the server session after restart. Restoration and token refresh do not extend idle time. Explicit activity extends the PostgreSQL deadline by 30 minutes. Active sessions can renew without an additional absolute cap.
- The UI batches input and checks session state approximately every 15 seconds. Background polling does not count as user activity. A suspended or offline app can require a new sign-in. Offline logout clears client state and records a local sign-out marker. It cannot confirm revocation until the server is reachable, and the server session can remain valid until idle expiry.
- Password, role and activation changes invalidate all sessions for that account. Logout revokes the current session only. API authentication checks the database. SignalR checks invocations and rechecks passive connections every 10 seconds. In-flight requests may finish.
- Run apps/api/tests/PlacementChecks/run.ps1 -Sessions with .NET 10, cached API dependencies, PostgreSQL tools and Node available. Override PgBin and Dotnet for local paths. The harness creates a temporary cluster and loopback API and tears both down. Do not point general-purpose fixture scripts at production.
