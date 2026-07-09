# API Reference

All endpoints are defined in `server.ts`. The API is a standard Express REST surface with JSON request/response bodies. No authentication is required.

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
| `GET` | `/api/workspaces/:projPath/files` | Recursively list files in a workspace (excludes `node_modules`, `.git`, `dist`) |
| `GET` | `/api/workspaces/:projPath/file?filePath=...` | Read a file's content |
| `POST` | `/api/workspaces/:projPath/file` | Write/edit a file directly — body: `{ filePath, content }` |
| `POST` | `/api/workspaces/:projPath/search` | Grep-like search across workspace files — body: `{ query }` |

## Agents

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/agents` | List all agents with their cards, permissions, and status |
| `POST` | `/api/agents/:id` | Update agent configuration — body: `{ authStatus, permissions }` |

## Tasks & Approvals

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/tasks` | List all tasks |
| `POST` | `/api/tasks` | Create a task — body: `{ projectId, title, description, agentId, mode, mcpProfileId }` |
| `POST` | `/api/tasks/:id/run` | Dispatch a task to its agent (async — returns immediately, agent runs in background) |
| `POST` | `/api/tasks/:id/diffs/:diffId/approve` | Approve a proposed file diff — applies the change to disk |
| `POST` | `/api/tasks/:id/diffs/:diffId/reject` | Reject a proposed file diff |
| `POST` | `/api/tasks/:id/commands/:cmdId/approve` | Approve and execute a shell command (returns mock output) |
| `POST` | `/api/tasks/:id/commands/:cmdId/reject` | Reject a shell command execution |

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
| `GET` | `/api/schedules` | List all scheduled tasks |
| `POST` | `/api/schedules` | Create a schedule — body: `{ title, cronExpression, agentId, taskConfig }`. `cronExpression: 'one-shot'` schedules 1 minute out; otherwise 2 hours out |
| `POST` | `/api/schedules/:id/toggle` | Toggle schedule active/paused |
| `POST` | `/api/schedules/:id/trigger` | Manually trigger a schedule immediately |
| `DELETE` | `/api/schedules/:id` | Delete a schedule |

The scheduler (`server/scheduler.ts`) polls every 10 seconds and triggers any active schedule whose `nextRun` time has passed. After triggering, it increments `nextRun` by 24 hours.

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

## Observability & Metrics

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/observability/chaos` | Toggle chaos engineering mode (injects artificial latency, CPU spikes, and failure rates) |
| `GET` | `/api/observability/perf` | Detailed performance data: 12-tick history with per-worker latency/CPU/RAM, microservice status, and 8×8 heatmap (workers × time slots) |
| `GET` | `/api/metrics` | Unified health metrics: CPU/memory arrays (15 points), network I/O, queue depth, active agents, running containers, service health map |
| `GET` | `/api/observability/metrics` | Alias for `/api/metrics` |

## Configuration

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/config/secrets` | Returns redacted config status (API key masked, APP_URL, isolation mode, policy mode, audit storage) |
| `POST` | `/api/config/secrets` | Mock endpoint for saving configuration (logs an audit entry, returns success) |
