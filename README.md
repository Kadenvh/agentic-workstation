# DocOps Harness

`agentic-workstation` is the local operating surface for DocOps. Its primary job is to expose
McQueenyML mission state, crew evidence, repository context, and human acceptance boundaries
without creating another authoritative copy of the project.

The canonical McQueenyML repository is mounted read-only. Mutable sample workspaces, simulated
services, workflow experiments, and legacy agent controls remain available under the UI's
`Lab` section; they are not presented as production runtime state. The primary `Operate`
navigation contains only the live DocOps board, repository, evidence, and schedule surfaces.

## Current Real Surfaces

| Surface | Source | Mutation policy |
|---|---|---|
| DocOps board | `C:/McQueenyML/ui/public/ops/missions.json` | Read-only |
| Repository browser | Mounted McQueenyML source tree | Read-only, text files only, 1 MB limit |
| Evidence Review | Validated `reports/crew-runs/<worker>/` results | Read-only; no mutation authority |
| DocOps Schedules | Native McQueenyML `/api/agents/docops-check` results | Read-only checks; evidence stored locally |
| Sandbox Approvals | `runtime-state/db.json` task diffs under `Lab` | Explicit diff-level approval |
| Sandbox workspaces | `./workspaces` | Bounded to each registered workspace |
| Gemini and Langfuse | Configured external services | Optional |

The adapter excludes secrets, credentials, private keys, generated data, logs, caches,
dependency trees, and symlinks. Workspace reads and writes reject traversal and resolved paths
outside their configured root.

The active schedule runs the native McQueenyML DocOps check through its API. The response must
prove an empty file set and false source, database, git, and GitHub mutation flags before the
harness records it. Scheduled workers and curation are not enabled.

Crew results currently provide summaries, recommendations, validation records, candidate truth
surfaces, and reports, but no exact file-diff contract. The harness therefore exposes them as
evidence only. It does not synthesize an apply action from prose.

## Prerequisites

- Docker Desktop with Docker Compose
- Node.js 20 or newer for bare-metal development
- npm 10 or newer
- A local McQueenyML checkout, normally `C:/McQueenyML`

## Docker Setup

In PowerShell:

```powershell
Copy-Item .env.example .env
# Fill every required Langfuse v3 secret and optional Gemini setting in .env.
pwsh -NoProfile -File tools/deploy.ps1
docker compose up -d langfuse langfuse-worker
docker compose ps
```

The deployment helper validates Compose, builds and recreates only `agent-workstation`, and
leaves existing Langfuse services untouched. During the build it uses a disposable Docker client
home so an unavailable Desktop credential helper cannot block public-image resolution. The
temporary directory is removed afterward; the user's global Docker configuration is neither
changed nor copied.

Use `-BuildOnly` to build without recreating the running container, and `-NoCache` when a clean
image build is required.

Langfuse v3 runs as a web service plus worker backed by Postgres, ClickHouse, Redis, and MinIO.
Its first boot uses the `LANGFUSE_INIT_*` values to provision the organization, project, admin
user, and API keypair. Set the workstation's `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` to
that same provisioned pair.

The default compose configuration binds the harness to
`C:/McQueenyML` at `/external-workspaces/mcqueenyml` with `read_only: true`. Override the host
location in `.env` when needed:

```dotenv
MCQUEENYML_HOST_ROOT="D:/path/to/McQueenyML"
MCQUEENYML_API_URL="http://host.docker.internal:8000/api"
DOCOPS_SCHEDULE_TIMEZONE="America/Chicago"
```

Open:

- DocOps harness: http://localhost:3000
- Langfuse: http://localhost:3010

Compose intentionally publishes the harness, Langfuse, and MinIO ports on all host adapters so
`frank:<port>` works for local consumers. The harness has no authentication; keep these ports
bounded by the host firewall and a trusted network or tailnet.

## Bare-Metal Setup

```powershell
npm install
$env:MCQUEENYML_ROOT = 'C:/McQueenyML'
$env:MCQUEENYML_API_URL = 'http://127.0.0.1:8000/api'
npm run dev
```

`MCQUEENYML_ROOT` is the path visible to the Node process. Docker uses the container path from
`docker-compose.yml`; bare-metal execution uses the host path directly.

## Validation

```powershell
npm test
npm run lint
npm run build
docker compose config --quiet
```

The test suite covers traversal rejection, read-only mission/repository access, secret
exclusion, symlink escape prevention, cron timezone calculation, and mutation-proof validation.

## Repository Map

| Path | Responsibility |
|---|---|
| `server/harness.ts` | Read-only McQueenyML adapter and mission-board validation |
| `server/docops-jobs.ts` | Native DocOps response validation and cron calculation |
| `server/scheduler.ts` | Read-only check execution and bounded local history |
| `server/paths.ts` | Canonical path containment for reads and writes |
| `server.ts` | Express API, approval projection, and UI server |
| `tools/deploy.ps1` | Credential-isolated workstation image build and deployment |
| `src/components/Dashboard.tsx` | Live DocOps mission and crew board |
| `src/components/RepositoryBrowser.tsx` | Canonical read-only source browser |
| `src/components/Scheduler.tsx` | Schedule state and native check evidence |
| `src/components/ApprovalCenter.tsx` | Diff-level human review boundary |
| `runtime-state/` | Local workstation state |
| `workspaces/` | Mutable lab sandboxes |
| `openwiki/` | Detailed architecture and operations reference |

Approved commands are authorization records only. No delegated command runner is currently
attached, so the harness does not fabricate command execution or output.
