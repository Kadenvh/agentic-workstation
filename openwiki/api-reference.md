# API Reference

All endpoints are defined in `server.ts`. The API is a standard Express REST surface with JSON request/response bodies. No authentication is required.

## DocOps Harness

These routes expose the canonical McQueenyML checkout through the read-only adapter in
`server/harness.ts`.

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/harness` | Adapter status, capabilities, mission summary, and mounted root |
| `GET` | `/api/harness/missions` | Validated `ui/public/ops/missions.json` artifact |
| `GET` | `/api/harness/reviews` | Latest validated Crew result summaries projected by the mission board |
| `GET` | `/api/harness/reviews/:workerId/:runId` | One validated Crew result with request, report, evidence, and validation details |
| `GET` | `/api/harness/files?path=...` | List one exposed repository directory |
| `GET` | `/api/harness/file?path=...` | Read one exposed text file (maximum 1 MB) |

The adapter rejects absolute paths, traversal, symlinks, secrets, credential/key files,
dependency trees, generated data, caches, and logs. Crew review routes only read mission-projected
results from `reports/crew-runs/<worker>/`. They expose no approve or write route because the Crew
result schema does not carry exact mutation proposals.

## Projects & Workspaces

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/projects` | List all projects |
| `POST` | `/api/projects` | Create a project — body: `{ name, description, remoteUrl }`. Creates a physical directory under `workspaces/` with a seed `README.md` and `src/index.ts` |
| `POST` | `/api/projects/:id/reset` | Reset a project workspace to a clean snapshot — deletes and recreates the directory |
| `DELETE` | `/api/projects/:id` | Delete a project and remove its workspace directory from disk |

### File Browser

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/workspaces/:projPath/files` | Recursively list bounded workspace files (excludes `node_modules`, `.git`, `dist`, and symlinks) |
| `GET` | `/api/workspaces/:projPath/file?filePath=...` | Read a bounded workspace file |
| `POST` | `/api/workspaces/:projPath/file` | Write a bounded workspace file - body: `{ filePath, content }` |
| `POST` | `/api/workspaces/:projPath/search` | Search bounded workspace files - body: `{ query }` |

All workspace paths are canonicalized and must remain under both `workspaces/` and the selected
project root after symlink resolution.

## Agents

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/agents` | List all agents with their cards, permissions, and status |
| `PATCH` | `/api/agents/:id` | Update agent configuration — body: `{ authStatus, permissions }` |

## Tasks & Approvals

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/tasks` | List all tasks |
| `POST` | `/api/tasks` | Create a task — body: `{ projectId, title, description, agentId, mode, mcpProfileId }` |
| `POST` | `/api/tasks/:id/run` | Dispatch a task to its agent (async — returns immediately, agent runs in background) |
| `GET` | `/api/approvals` | Project pending Lab task diffs into the sandbox-approval contract |
| `POST` | `/api/approvals/:taskId/approve` | Apply one exact diff - body: `{ diffId, allowedCommands }` |
| `POST` | `/api/approvals/:taskId/reject` | Reject one exact diff - body: `{ diffId, feedback }` |
| `POST` | `/api/tasks/:id/diffs/:diffId/approve` | Approve a proposed file diff — applies the change to disk |
| `POST` | `/api/tasks/:id/diffs/:diffId/reject` | Reject a proposed file diff |
| `POST` | `/api/tasks/:id/commands/:cmdId/approve` | Record command authorization for a delegated runner; no shell is executed |
| `POST` | `/api/tasks/:id/commands/:cmdId/reject` | Reject a proposed command authorization |

## Workflows

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/workflows` | List all workflow templates |
| `POST` | `/api/workflows` | Create a workflow — body: `{ name, description, projectId, steps, startStepId, version }` |
| `PUT` | `/api/workflows/:id` | Update a workflow (increments version if not specified) |
| `DELETE` | `/api/workflows/:id` | Delete a workflow |
| `POST` | `/api/workflows/:id/trigger` | Trigger a workflow — creates a task and steps through the pipeline with 4-second delays between steps |

## MCP (Model Context Protocol)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/mcp/servers` | List MCP servers |
| `POST` | `/api/mcp/servers` | Register an MCP server — body: `{ name, image, tools, ports }` |
| `POST` | `/api/mcp/servers/:id/toggle` | Toggle server status (running ↔ stopped) |
| `GET` | `/api/mcp/profiles` | List MCP profiles |
| `POST` | `/api/mcp/profiles` | Create a profile — body: `{ name, description, servers, allowedTools }` |
| `POST` | `/api/mcp/test` | Test-invoke an MCP tool — body: `{ serverId, toolName, args }`. Returns simulated results for `read_file` and `http_get` |

## A2A (Agent-to-Agent)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/a2a/messages` | List all A2A messages |
| `POST` | `/api/a2a/messages` | Send a message — body: `{ fromAgent, toAgent, type, content }`. Types: `request`, `response`, `delegate`, `status_update` |

## Schedules (HERMES)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/schedules` | List the registered DocOps checks with status, next run, and bounded history |
| `POST` | `/api/schedules/:id/toggle` | Pause or resume a schedule; returns the updated schedule, or 404 |
| `POST` | `/api/schedules/:id/trigger` | Run the native read-only check immediately; returns the completed run, 404 when absent, or 409 when already running |

The scheduler (`server/scheduler.ts`) polls every 10 seconds. `cron-parser` computes the next
occurrence in the configured timezone. Results come from McQueenyML's native
`GET /api/agents/docops-check` endpoint and are persisted only after its zero-mutation proof is
validated. There are no schedule create/delete endpoints and no worker dispatch in this phase.

## Service Catalog

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/services` | List all container services |
| `POST` | `/api/services` | Create a custom service — body: `{ name, description, image, ports, env }` |
| `POST` | `/api/services/:id/toggle` | Toggle service running/stopped |
| `POST` | `/api/services/:id/rebuild` | Trigger a rebuild (sets status to `rebuilding` for 4 seconds, then `running`) |

## Audit & Security

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/audit` | List all audit log entries (most recent first, capped at 500) |
| `POST` | `/api/audit/clear` | Reset the entire database to seed data |

## Lab: Simulated Metrics

These routes expose procedurally generated Lab data. They are not an operational telemetry source.

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/observability/chaos` | Toggle simulated stress mode (injects artificial latency, CPU spikes, and failure rates) |
| `GET` | `/api/observability/perf` | Generated performance data: 12-tick history with per-worker latency/CPU/RAM, simulated service status, and 8×8 heatmap (workers × time slots) |
| `GET` | `/api/metrics` | Generated health metrics: CPU/memory arrays (15 points), network I/O, queue depth, active agents, simulated containers, and service state |
| `GET` | `/api/observability/metrics` | Alias for `/api/metrics` |

## Configuration

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/config/secrets` | Returns redacted config status (API key masked, APP_URL, isolation mode, policy mode, audit storage) |
| `POST` | `/api/config/secrets` | Mock endpoint for saving configuration (logs an audit entry, returns success) |
