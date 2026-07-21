# Operations

## Deployment

### Docker Compose (Recommended)

The `docker-compose.yml` defines seven services:

| Service | Container | Host Port | Purpose |
|---------|-----------|-----------|---------|
| `agent-workstation` | `agent-workstation-app` | 3000 | The unified server (API + UI) |
| `langfuse` | `langfuse-server` | 3010 | Langfuse v3 web console |
| `langfuse-worker` | `langfuse-worker` | (internal) | Langfuse asynchronous worker |
| `langfuse-db` | `langfuse-postgres-db` | (internal) | Postgres 16 storage for Langfuse |
| `clickhouse` | `langfuse-clickhouse` | (internal) | Langfuse event and analytics storage |
| `redis` | `langfuse-redis` | (internal) | Langfuse queue and cache |
| `minio` | `langfuse-minio` | 9090, 9091 | S3-compatible media storage and console |

Postgres, ClickHouse, and Redis are compose-internal. The selected host ports use wildcard
publishing so local clients resolving `frank` through any adapter can connect.

```powershell
Copy-Item .env.example .env
# Confirm MCQUEENYML_HOST_ROOT and fill optional Gemini/Langfuse settings
pwsh -NoProfile -File tools/deploy.ps1
docker compose up -d langfuse langfuse-worker
```

`tools/deploy.ps1` validates Compose, builds the `agent-workstation` image, and recreates only
that service. Existing Langfuse containers are left untouched. Use `-BuildOnly` to stop after the
image build or `-NoCache` to force a clean build.

For build reproducibility in non-interactive sessions, the helper creates an empty Docker client
configuration under a uniquely named system temporary directory and points `USERPROFILE`, `HOME`,
and `DOCKER_CONFIG` there only for the build. It restores the process environment and removes the
directory before deployment. The global Docker configuration and credential store are not changed
or copied.

The second command starts Langfuse v3 and automatically starts its four backing-service
dependencies. All required v3 secrets must be populated in `.env` first.

### Langfuse Provisioning

The compose file passes `LANGFUSE_INIT_*` values for first-boot org, project, user, and API-keypair provisioning. Set these in `.env`:

- `LANGFUSE_INIT_ORG_ID` / `LANGFUSE_INIT_ORG_NAME`
- `LANGFUSE_INIT_PROJECT_ID` / `LANGFUSE_INIT_PROJECT_NAME`
- `LANGFUSE_INIT_PROJECT_PUBLIC_KEY` / `LANGFUSE_INIT_PROJECT_SECRET_KEY` — the API keypair to provision
- `LANGFUSE_INIT_USER_EMAIL` / `LANGFUSE_INIT_USER_NAME` / `LANGFUSE_INIT_USER_PASSWORD` — admin user

Set `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` in `.env` to the same values as `LANGFUSE_INIT_PROJECT_PUBLIC_KEY` / `LANGFUSE_INIT_PROJECT_SECRET_KEY` so the workstation traces into the provisioned project from the start. No UI signup is required.

### Dockerfile (Multi-Stage)

```
Stage 1 (builder):  node:20-alpine → npm ci → npm run build
Stage 2 (runner):   node:20-alpine → npm ci --only=production → COPY dist/
```

The runner stage creates `runtime-state/` and `workspaces/` directories and declares them as `VOLUME` mounts.

### Volume Persistence

| Storage | Container Path | Purpose |
|-----------|---------------|---------|
| `./runtime-state` | `/app/runtime-state` | `db.json` — all application state (projects, tasks, agents, schedules, audit logs, workflows) |
| `./workspaces` | `/app/workspaces` | Physical project directories, source files, and markdown wiki |
| `${MCQUEENYML_HOST_ROOT}` | `/external-workspaces/mcqueenyml` | Canonical McQueenyML source, mounted read-only |
| `langfuse-pg-v3-data` | `/var/lib/postgresql/data` | Langfuse relational state |
| `langfuse-clickhouse-data` | `/var/lib/clickhouse` | Langfuse analytics data |
| `langfuse-clickhouse-logs` | `/var/log/clickhouse-server` | ClickHouse logs |
| `langfuse-minio-data` | `/data` | Langfuse event and media objects |
| `langfuse-redis-data` | `/data` | Redis persistence |

These bind mounts and named volumes are created automatically on first launch. Deleting them
resets the corresponding application or tracing state.
The McQueenyML mount is external authority and is never initialized, copied, or deleted by the harness.

### Bare Metal

```bash
npm install
npm run dev     # Development: tsx server.ts with Vite HMR
npm run build   # Production: vite build + esbuild server.ts → dist/
npm run start   # Production: node dist/server.cjs
npm run clean   # Remove dist/
npm run lint    # tsc --noEmit (type checking only)
npm test        # Adapter and path-boundary regression tests
```

## Environment Variables

Defined in `.env.example` unless the source column says process/deploy only:

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | Yes (for real AI) | Google Gemini API key. If unset or `"MY_GEMINI_API_KEY"`, agents run in simulation mode |
| `APP_URL` | No | Self-referential URL for the service (default: `http://localhost:3000`) |
| `PORT` | No | Server listen port; validated integer from `1` through `65535` (default: `3000`) |
| `NODE_ENV` | Process/deploy only | `production` or `development` (controls Vite middleware vs static serving). Do not put it in `.env`; Docker sets it directly and Vite owns build mode. |
| `MCQUEENYML_HOST_ROOT` | Docker harness | Host path to the canonical McQueenyML checkout (default: `C:/McQueenyML`) |
| `MCQUEENYML_ROOT` | Bare-metal harness | McQueenyML path visible to the Node process (default: `C:/McQueenyML`; Docker overrides it with the container mount path) |
| `MCQUEENYML_API_URL` | DocOps scheduler | Native API base URL (Docker default: `http://host.docker.internal:8000/api`; bare-metal default: `http://127.0.0.1:8000/api`) |
| `DOCOPS_SCHEDULE_TIMEZONE` | DocOps scheduler | IANA timezone for the seeded daily check (default: `America/Chicago`) |
| `NEXTAUTH_SECRET` | Langfuse | Min 32 characters for Langfuse session encryption |
| `NEXTAUTH_URL` | Langfuse | Langfuse public URL (default: `http://localhost:3010`) |
| `SALT` | Langfuse | Hashing salt for Langfuse API key generation |
| `ENCRYPTION_KEY` | Langfuse v3 | 64-character hex key for encrypted credentials |
| `CLICKHOUSE_PASSWORD` | Langfuse v3 | ClickHouse service password |
| `MINIO_ROOT_PASSWORD` | Langfuse v3 | MinIO root and S3 access secret |
| `REDIS_AUTH` | Langfuse v3 | Redis authentication secret |
| `LANGFUSE_PUBLIC_KEY` | Optional | Langfuse project public key for trace ingestion |
| `LANGFUSE_SECRET_KEY` | Optional | Langfuse project secret key for trace ingestion |
| `LANGFUSE_HOST` | Optional | Langfuse server URL (default: `http://langfuse:3000` in Docker, `http://localhost:3010` bare-metal) |
| `LANGFUSE_INIT_*` | Optional | First-boot org, project, admin user, and API-keypair values. See [Langfuse Provisioning](#langfuse-provisioning) above |

> **Note**: The `PORT` environment variable is defined in `.env.example` but the server hardcodes `const PORT = 3000` in `server.ts`. Changing the env var alone will not change the listen port.

## Langfuse Integration

The Docker Compose stack uses Langfuse v3 web and worker images with Postgres 16, ClickHouse,
Redis, and MinIO backing services. Environment variables are passed through from `.env` to the
workstation container for LLM trace ingestion.

Tracing is optional - the workstation functions normally without Langfuse keys configured.

### Tracing Module (`server/langfuse.ts`)

The tracing implementation is a lightweight module with no SDK dependency — it posts directly to the Langfuse `/api/public/ingestion` REST API using HTTP Basic auth. The `traceGeneration()` function:

- Is a silent no-op when `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` are not set
- Never blocks or affects the underlying agent call (failures are caught and logged once)
- Creates a Langfuse trace + generation pair with model name, input/output, token usage, and metadata (taskId, taskTitle, project)
- Is called fire-and-forget (`void traceGeneration(...)`) after every real Gemini API call in `server/agents.ts`

## Lab: Simulated Metrics

### Metrics Generation

The Lab metrics view generates procedural data in `server.ts` using sinusoidal functions seeded by a monotonically increasing `metricSeconds` counter. It is not an operational telemetry source:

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
- **Simulation vs reality**: The DocOps mission/repository adapter, Crew evidence review, native scheduled DocOps checks, bounded Lab file operations, Gemini API calls, and Langfuse tracing are real. Crew evidence and scheduled checks are read-only and have no mutation action. Container services, MCP tool calls, metrics, and workflow step execution remain simulated under `Lab`. Command approval records authorization only; no runner is attached.
- **Audit log cap**: The audit log is capped at 500 entries (in-memory `unshift`/`pop`). Old entries are permanently lost.
- **Security: no auth + bounded lab writes**: The server has no authentication and the lab API can write inside registered `workspaces/`. Ports 3000, 3010, 9090, and 9091 are intentionally published on all host adapters for `frank:<port>` clients. Keep them behind the host firewall and a trusted network. The canonical McQueenyML mount remains read-only.

## CI: Scheduled OpenWiki Updates

A GitHub Actions workflow (`.github/workflows/openwiki-update.yml`) runs `openwiki --update --print` daily at 08:00 UTC (midnight PST). It uses the `ANTHROPIC_API_KEY` repository secret with the `claude-sonnet-5` model and creates a pull request on the `openwiki/update` branch via `peter-evans/create-pull-request@v7`.
