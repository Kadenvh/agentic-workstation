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

The frontend (`src/App.tsx`) fetches all data on mount via `loadAllData()`, then polls dynamic data (tasks, A2A messages, metrics, services, workflows) every 5 seconds via `syncDynamicData()`. There is no WebSocket or server-sent events — all updates are client-pulled.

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
| schedules | `ScheduledTask[]` | HERMES automation schedules |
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
| `Dashboard.tsx` | Overview metrics, active agents, recent tasks |
| `Projects.tsx` | Project list, creation, git status display |
| `Workspaces.tsx` | File browser, editor, search across workspace files |
| `AgentConsole.tsx` | Agent roster, permission management, trust scores |
| `A2AConsole.tsx` | Agent-to-agent message log and composition |
| `MCPConsole.tsx` | MCP server management, profile configuration, tool testing |
| `TaskConsole.tsx` | Task creation, dispatch, log viewing |
| `ApprovalCenter.tsx` | Pending diff approvals, command execution gates |
| `Scheduler.tsx` | HERMES schedule management, cron rules |
| `ServiceCatalog.tsx` | Container service lifecycle (start/stop/rebuild) |
| `SecurityPolicy.tsx` | Audit log viewer, system reset |
| `Observability.tsx` | Performance heatmaps, chaos engineering, resource trends |
| `DocCenter.tsx` | Markdown wiki viewer for `/workspaces/wiki/` |
| `WorkflowComposer.tsx` | Visual workflow designer with D3-based node graph |

### State Management

All state lives in `App.tsx` via `useState`. There is no Redux, Zustand, or context-based store. Child components receive data and callback handlers as props. The `App.tsx` component owns:

- `projects`, `selectedProject`
- `agents`
- `mcpServers`, `mcpProfiles`
- `tasks`
- `messages` (A2A)
- `services`
- `metrics`
- `workflows`

### Type System (`src/types.ts`)

All domain interfaces are defined in `src/types.ts` and shared between client and server. Key types:

- **`Project`** — workspace with git status (clean, ahead, behind, untracked, modified, staged)
- **`Agent`** — typed as `'claude-code' | 'codex' | 'crush' | 'hermes' | 'openwiki' | 'wiki-worker' | 'custom'` with `AgentCard` (trust score, signature, public key) and `permissions`
- **`Task`** — lifecycle with `proposedDiffs[]` and `commandApprovals[]`
- **`MCPServer` / `MCPProfile`** — tool routing and access control
- **`Workflow` / `WorkflowStep`** — multi-agent pipeline definitions with conditional branching
- **`ScheduledTask`** — HERMES cron-like schedules
- **`AuditLog`** — categorized security event log

## Server Startup Sequence

1. `dotenv.config()` loads environment variables
2. `import { db }` triggers `WorkstationDatabase` constructor → loads/seeds `db.json`, creates workspace files
3. `startScheduler()` launches the HERMES interval (10-second tick)
4. Express routes are registered (projects, agents, tasks, workflows, MCP, A2A, schedules, services, audit, observability, config)
5. `startViteServer()` integrates Vite middleware (dev) or static serving (prod) and starts listening on port 3000

## Important Design Notes

- **No authentication**: The server has no auth middleware. It's designed for local/single-user operation.
- **Synchronous file I/O**: Database reads/writes use `fs.readFileSync`/`fs.writeFileSync`. This is acceptable for a single-user local workstation but would be a bottleneck under concurrent load.
- **Mixed real and simulated**: Agent task execution can use real Gemini API calls or fall back to simulation. Container services, MCP tools, and metrics are all simulated with mock data. The observability metrics are procedurally generated with sinusoidal patterns.
- **Workspace files are real**: Unlike the simulated services, the files under `workspaces/` are actual files on disk. Agent diffs are applied to real files, and the file browser reads real directory contents.
