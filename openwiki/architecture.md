# Architecture

## Single-Port Unified Server

The entire application runs on a single Express server listening on port 3000 (`server.ts`). There is no separate frontend server — the same process serves both the REST API and the web UI.

### Development Mode

When `NODE_ENV !== 'production'`, the server starts Vite in middleware mode:

```typescript
const vite = await createViteServer({
  server: { middlewareMode: true },
  appType: 'spa',
});
app.use(vite.middlewares);
```

This provides hot module replacement (HMR) during development. HMR can be disabled via the `DISABLE_HMR` environment variable (see `vite.config.ts`), which also disables file watching to reduce CPU usage during agent edits.

### Production Mode

When `NODE_ENV === 'production'`, the server serves the pre-built static assets from `dist/`:

```typescript
app.use(express.static(distPath));
app.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));
```

The production build is a two-step process (`npm run build`):
1. **Vite** compiles the React frontend into `dist/`
2. **esbuild** bundles `server.ts` into `dist/server.cjs` (CommonJS, external packages)

## Data Flow

```
Browser (React SPA)
    ↕  HTTP (5-second polling)
Express Server (server.ts)
    ↕  in-process calls
WorkstationDatabase (server/db.ts)
    ↕  read/write
runtime-state/db.json (JSON file on disk)
```

The frontend (`src/App.tsx`) fetches all data on mount via `loadAllData()`, then polls dynamic Lab data (tasks, A2A messages, services, workflows) every 5 seconds via `syncDynamicData()`. Several components run their own independent polling intervals. There is no WebSocket or server-sent events — all updates are client-pulled.

| Component | Interval | Endpoints Polled |
|-----------|----------|-----------------|
| `App.tsx` (`syncDynamicData`) | 5 s | `/api/tasks`, `/api/a2a/messages`, `/api/services`, `/api/workflows` |
| `Dashboard.tsx` | 15 s | `/api/harness`, `/api/harness/missions` |
| `Observability.tsx` (Lab) | 6 s | `/api/metrics`, `/api/observability/perf` |
| `Scheduler.tsx` | 30 s | `/api/schedules` |

## Canonical DocOps Adapter

The primary surface does not copy McQueenyML into `workspaces/`. `server/harness.ts` reads a
configured repository root and exposes only a narrow, read-only contract:

```
McQueenyML host checkout
    -> read-only Docker bind mount
HarnessAdapter
    -> validated mission artifact + Crew evidence + filtered text-file reads
Express /api/harness/*
    -> Dashboard + CrewReviewQueue + RepositoryBrowser
```

`MCQUEENYML_ROOT` selects the path visible to the Node process. Docker sets it to
`/external-workspaces/mcqueenyml`; `MCQUEENYML_HOST_ROOT` selects the host bind source. The
mission board is polled every 15 seconds. The adapter excludes secrets, generated corpora,
dependency trees, caches, logs, and all symlinks.

Crew review projection is intentionally narrower than repository browsing. The mission board names
the latest worker result, and the adapter requires its path to match
`reports/crew-runs/<worker>/<run>.json` before reading the result, request, or markdown report. It
validates worker/run identity and the v1 result shape. Current Crew results do not contain target
paths, reviewed baselines, or patches, so this flow has no mutation action. The mutable task-diff
workflow remains a clearly labeled Lab surface.

`server/paths.ts` is the shared boundary for mutable lab workspaces. It rejects absolute paths
and traversal, resolves existing paths with `realpath`, and validates the nearest existing
ancestor before a new file is written. This same boundary protects approved diffs.

## Database Layer (`server/db.ts`)

The `WorkstationDatabase` class is a simple JSON-file-backed store. On construction it:

1. Ensures `runtime-state/` and `workspaces/` directories exist.
2. Loads `runtime-state/db.json` if it exists, parsing all collections.
3. If the file doesn't exist or is corrupt, seeds it with initial mock data and saves.
4. Calls `seedWorkspaceFiles()` to create physical project directories and source files under `workspaces/`.

### Collections

The database manages these in-memory arrays, all persisted to `db.json` on every mutation:

| Collection | Type | Purpose |
|-----------|------|---------|
| projects | `Project[]` | Registered project workspaces with git status |
| agents | `Agent[]` | Agent configurations and permissions |
| tasks | `Task[]` | Task queue with logs, diffs, approvals |
| mcpServers | `MCPServer[]` | MCP server definitions and tool catalogs |
| mcpProfiles | `MCPProfile[]` | Tool access profiles |
| containerServices | `ContainerService[]` | Simulated microservice catalog |
| schedules | `ScheduledTask[]` | Native read-only DocOps schedule state and bounded run evidence |
| auditLogs | `AuditLog[]` | Security/event audit trail (capped at 500) |
| a2aMessages | `A2AMessage[]` | Agent-to-agent communication log |
| workflows | `Workflow[]` | Visual workflow templates |

Every `add*`, `update*`, or `delete*` call immediately calls `this.save()`, which writes the entire database to disk. There is no batching or debouncing — each mutation is a synchronous file write.

### Audit Log Behavior

`addAuditLog()` uses `unshift()` (most recent first) and caps at 500 entries by popping the oldest. This means the audit log is an in-memory ring buffer persisted to disk.

## Frontend Architecture (`src/`)

The frontend is a single-page React application with no routing library. Navigation is managed via a `activeTab` state variable in `App.tsx`.

### Component Map

| Component | Purpose |
|-----------|---------|
| `Dashboard.tsx` | Live DocOps missions, crew evidence, acceptance summary |
| `RepositoryBrowser.tsx` | Read-only browser for the canonical McQueenyML checkout |
| `CrewReviewQueue.tsx` | Read-only Crew run evidence, validation, and report inspection |
| `Projects.tsx` | Project list, creation, git status display |
| `Workspaces.tsx` | File browser, code editor, wiki page editor, and search across workspace files |
| `AgentConsole.tsx` | Agent roster, permission management, trust scores |
| `A2AConsole.tsx` | Agent-to-agent message log and composition |
| `MCPConsole.tsx` | MCP server management, profile configuration, tool testing |
| `TaskConsole.tsx` | Lab-only sandbox task creation, dispatch, and log viewing |
| `ApprovalCenter.tsx` | Lab-only sandbox diff approvals and delegated command authorization |
| `Scheduler.tsx` | Read-only DocOps schedule state, controls, and native check evidence |
| `ServiceCatalog.tsx` | Container service lifecycle (start/stop/rebuild) |
| `SecurityPolicy.tsx` | Audit log viewer, containment policy toggles |
| `Observability.tsx` | Lab-only simulated heatmaps, chaos controls, and resource trends |
| `DocCenter.tsx` | Static help page with WSL2/Docker Desktop setup guide and FAQ |
| `WorkflowComposer.tsx` | Visual workflow designer with D3-based node graph |

### State Management

All state lives in `App.tsx` via `useState`. There is no Redux, Zustand, or context-based store. Child components receive data and callback handlers as props. The `App.tsx` component owns:

- `projects`, `selectedProject`
- `agents`
- `mcpServers`, `mcpProfiles`
- `tasks`
- `messages` (A2A)
- `services`
- `workflows`

### Known Component Issues

- **`SecurityPolicy.tsx`** references `log.action`, `log.userEmail`, and `log.details` on audit log entries, but the server's `AuditLog` interface defines `{ level, category, message, details, agentId, taskId }`. This mismatch means the audit log panel renders undefined values for `action` and `userEmail`. The component does not currently guard against this shape difference.
- **`Workspaces.tsx`** attempts to fetch wiki pages from `/api/workspaces/wiki/files` and `/api/workspaces/wiki/file`, but these routes do not exist in `server.ts`. The component falls back to hardcoded mock wiki content when the API calls fail.
- **No error boundary**: `App.tsx` does not contain a `ViewErrorBoundary` or any React error boundary wrapper. If a component throws during render, the entire cockpit white-screens.

### Type System (`src/types.ts`)

All domain interfaces are defined in `src/types.ts` and shared between client and server. Key types:

- **`Project`** — workspace with git status (clean, ahead, behind, untracked, modified, staged)
- **`Agent`** — typed as `'claude-code' | 'codex' | 'crush' | 'hermes' | 'openwiki' | 'wiki-worker' | 'custom'` with `AgentCard` (trust score, signature, public key) and `permissions`
- **`Task`** — lifecycle with `proposedDiffs[]` and `commandApprovals[]`
- **`MCPServer` / `MCPProfile`** — tool routing and access control
- **`Workflow` / `WorkflowStep`** — multi-agent pipeline definitions with conditional branching
- **`ScheduledTask` / `ScheduleRun`** — timezone-aware DocOps checks and their bounded evidence history
- **`AuditLog`** — categorized security event log

## Server Startup Sequence

1. `dotenv.config()` loads environment variables
2. `import { db }` triggers `WorkstationDatabase` constructor → loads/seeds `db.json`, creates workspace files
3. `startScheduler()` validates cron state and launches the read-only DocOps interval (10-second tick)
4. Express routes are registered (harness, projects, agents, tasks, approvals, workflows, MCP, A2A, schedules, services, audit, observability, config)
5. `startViteServer()` integrates Vite middleware (dev) or static serving (prod) and starts listening on port 3000

## Important Design Notes

- **No authentication**: The server has no auth middleware. It's designed for local/single-user operation.
- **Synchronous file I/O**: Database reads/writes use `fs.readFileSync`/`fs.writeFileSync`. This is acceptable for a single-user local workstation but would be a bottleneck under concurrent load.
- **Mixed real and simulated**: Mission/repository reads, Crew evidence, native scheduled DocOps checks, and optional Gemini calls are real. Container services, MCP tools, workflows, and metrics remain simulated under `Lab`.
- **Command authorization is not command execution**: Approval endpoints record selected commands for a future delegated runner. No shell process is started and no success output is fabricated.
- **Langfuse tracing is real**: When `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` are set, every real Gemini API call is traced to Langfuse via `server/langfuse.ts` (a dependency-free module that posts to the Langfuse ingestion REST API). Tracing is fire-and-forget — it never blocks or affects the agent call.
- **Workspace files are real**: Unlike the simulated services, the files under `workspaces/` are actual files on disk. Agent diffs are applied to real files, and the file browser reads real directory contents.
