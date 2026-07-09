# Operations

## Deployment

### Docker Compose (Recommended)

The `docker-compose.yml` defines three services:

| Service | Container | Port | Purpose |
|---------|-----------|------|---------|
| `agent-workstation` | `agent-workstation-app` | 3000 | The unified server (API + UI) |
| `langfuse` | `langfuse-server` | 3010 | LLM tracing and observability console |
| `langfuse-db` | `langfuse-postgres-db` | 5432 | Postgres storage for Langfuse |

```bash
cp .env.example .env
# Fill in GEMINI_API_KEY, NEXTAUTH_SECRET, SALT, and Langfuse keys
docker compose up -d --build
```

**First-time Langfuse setup**: Open http://localhost:3010, sign up for admin credentials, create a project, generate an API keypair, then paste `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` back into `.env` and restart.

### Dockerfile (Multi-Stage)

```
Stage 1 (builder):  node:20-alpine → npm ci → npm run build
Stage 2 (runner):   node:20-alpine → npm ci --only=production → COPY dist/
```

The runner stage creates `runtime-state/` and `workspaces/` directories and declares them as `VOLUME` mounts.

### Volume Persistence

| Host Path | Container Path | Purpose |
|-----------|---------------|---------|
| `./runtime-state` | `/app/runtime-state` | `db.json` — all application state (projects, tasks, agents, schedules, audit logs, workflows) |
| `./workspaces` | `/app/workspaces` | Physical project directories, source files, and markdown wiki |

These directories are created automatically on first launch. Deleting them resets the system to seed state.

### Bare Metal

```bash
npm install
npm run dev     # Development: tsx server.ts with Vite HMR
npm run build   # Production: vite build + esbuild server.ts → dist/
npm run start   # Production: node dist/server.cjs
npm run clean   # Remove dist/
npm run lint    # tsc --noEmit (type checking only)
```

## Environment Variables

Defined in `.env.example`:

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | Yes (for real AI) | Google Gemini API key. If unset or `"MY_GEMINI_API_KEY"`, agents run in simulation mode |
| `APP_URL` | No | Self-referential URL for the service (default: `http://localhost:3000`) |
| `PORT` | No | Server listen port (default: `3000`, hardcoded in `server.ts`) |
| `NODE_ENV` | No | `production` or `development` (controls Vite middleware vs static serving) |
| `NEXTAUTH_SECRET` | Langfuse | Min 32 characters for Langfuse session encryption |
| `NEXTAUTH_URL` | Langfuse | Langfuse public URL (default: `http://localhost:3010`) |
| `SALT` | Langfuse | Hashing salt for Langfuse API key generation |
| `LANGFUSE_PUBLIC_KEY` | Optional | Langfuse project public key for trace ingestion |
| `LANGFUSE_SECRET_KEY` | Optional | Langfuse project secret key for trace ingestion |
| `LANGFUSE_HOST` | Optional | Langfuse server URL (default: `http://localhost:3010`) |

> **Note**: The `PORT` environment variable is defined in `.env.example` but the server hardcodes `const PORT = 3000` in `server.ts`. Changing the env var alone will not change the listen port.

## Langfuse Integration

Added in commit `74d249d` ("feat: integrate Langfuse tracing stack"). The Docker Compose stack includes:
- **Langfuse v2** image with NextAuth authentication
- **Postgres 16 Alpine** for Langfuse data storage
- Environment variables passed through from `.env` to the workstation container

The Langfuse keys (`LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_HOST`) are passed to the workstation container for LLM trace ingestion. Tracing is optional — the workstation functions normally without Langfuse keys configured.

## Observability

### Metrics Generation

The server generates procedural metrics in `server.ts` using sinusoidal functions seeded by a monotonically increasing `metricSeconds` counter:

- **`/api/metrics`** — 15-point CPU/memory/network arrays, queue depth (count of pending+running tasks), active agents, running containers, service health map
- **`/api/observability/perf`** — 12-tick history with per-worker latency/CPU/RAM, 8 microservices with status/uptime/latency, 8×8 heatmap (workers × hour slots)

### Chaos Engineering

`POST /api/observability/chaos` toggles a `chaosActive` flag that:
- Triples CPU/memory values (multiplier: 3.5× for perf, 2.5× for metrics)
- Increases failure rate from 4% to 35%
- Degrades service health status (healthy → degraded/unhealthy)
- Spikes latency values (e.g., Claude latency from ~4.2s to ~12.8s)
- Logs an error-level audit entry when activated

The chaos state is in-memory (not persisted to `db.json`) and resets on server restart.

## Service Catalog

The catalog (`ContainerService[]`) represents simulated microservices:

| Service | Image | Simulated Role |
|---------|-------|----------------|
| `gui-web` | `workspace/gui-web:latest` | React control panel |
| `runtime-api` | `workspace/runtime-api:latest` | Orchestration engine |
| `postgres-db` | `postgres:15-alpine` | Metadata store |
| `nats-bus` | `nats:2.9-alpine` | Pub-sub event bus |
| `claude-code-worker` | `agent/claude-worker:v1.2` | Claude CLI executor |

These are **simulated** — no actual Docker containers are started for these services. The `toggle` and `rebuild` endpoints modify database state and log audit entries. The `rebuild` endpoint uses a 4-second `setTimeout` to simulate a build process.

## Database Reset

`POST /api/audit/clear` calls `db.resetDB()` which re-seeds the entire database to initial mock data. This also recreates workspace seed files. Use this to return to a clean state after experimentation.

## Watch Outs

- **No auth**: The server exposes all endpoints without authentication. Do not expose it to untrusted networks.
- **Synchronous DB writes**: Every mutation triggers a full `JSON.stringify` + `fs.writeFileSync` of the entire database. Under heavy use this could cause I/O contention.
- **Hardcoded port**: `server.ts` uses `const PORT = 3000` regardless of the `PORT` env var.
- **Simulation vs reality**: Only Gemini API calls and file operations are real. Container services, MCP tool calls, command execution, metrics, and workflow step execution are all simulated. The Langfuse tracing integration is configured but trace ingestion depends on the optional Langfuse keys being set.
- **Audit log cap**: The audit log is capped at 500 entries (in-memory `unshift`/`pop`). Old entries are permanently lost.
