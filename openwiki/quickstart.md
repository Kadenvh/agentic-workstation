# DocOps Harness - Quickstart

## What Is This?

The **DocOps Harness** is a local browser-based operating surface for McQueenyML mission state,
crew evidence, canonical source context, and explicit human review. It reads the existing
McQueenyML checkout through a narrow adapter instead of cloning or taking ownership of it.

The original agent-workstation experiments remain available under `Lab`. Gemini-backed task
proposals and Langfuse tracing can be configured. Native scheduled DocOps checks are read-only;
task, service, MCP, A2A, workflow, and metrics simulations remain visibly separate from the
primary DocOps surface. Approved commands are authorization records only; no command runner is
currently attached.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Express.js (TypeScript, compiled via esbuild) |
| Frontend | React 19 + Vite 6 + Tailwind CSS 4 |
| AI Engine | `@google/genai` (Gemini API) |
| State Storage | JSON file (`runtime-state/db.json`) |
| Tracing | Langfuse v3 (web + worker with Postgres, ClickHouse, Redis, and MinIO) |
| Visualization | Recharts, D3.js |
| Deployment | Docker Compose (workstation + seven-service Langfuse v3 stack) |

## How to Run

### Docker (Recommended)

```powershell
Copy-Item .env.example .env
# Confirm MCQUEENYML_HOST_ROOT (default C:/McQueenyML)
# Add Gemini and Langfuse settings only when those optional integrations are needed
# Set LANGFUSE_INIT_* to headlessly provision the Langfuse org/project/API keys on first boot
pwsh -NoProfile -File tools/deploy.ps1
docker compose up -d langfuse langfuse-worker
```

The helper builds and recreates only the workstation service. Its build uses a disposable Docker
client home and does not modify or copy the user's global Docker credential configuration. Use
`-BuildOnly` for image validation without deployment or `-NoCache` for a clean build.
The second command starts Langfuse v3 and its Postgres, ClickHouse, Redis, and MinIO dependencies.

- **Workstation UI:** http://localhost:3000
- **Langfuse Console:** http://localhost:3010 (log in with `LANGFUSE_INIT_USER_EMAIL` / `LANGFUSE_INIT_USER_PASSWORD`)

### Bare Metal

```bash
npm install
$env:MCQUEENYML_ROOT = 'C:/McQueenyML'
npm run dev      # Development with live TSX transpilation
# or
npm run build && npm run start   # Production build
```

The server listens on port **3000** in both modes.

## Core Concepts

- **DocOps board** - Live missions, crew registry, evidence, and acceptance counts from McQueenyML's generated mission artifact.
- **Canonical repository** - Read-only, filtered source and documentation access to the mounted McQueenyML checkout.
- **Evidence Review** - Validated Crew result summaries, recommendations, checks, candidate truth surfaces, requests, and reports. Evidence is read-only because current results contain no exact file diffs.
- **Agents** — Experimental coding-agent records with permissions, trust scores, and MCP profiles under `Lab`.
- **Sandbox Runs** - Lab-only task experiments that progress through approval gates before bounded file mutations or command authorization.
- **MCP Servers & Profiles** — Model Context Protocol servers provide tools (file read/write, shell execution, HTTP fetch). Profiles bundle allowed tools per agent.
- **A2A Messages** — Agent-to-agent communication channel for delegation, status updates, and handoffs.
- **Workflows** — Multi-step visual pipelines combining sequential, parallel, conditional, and handoff steps across multiple agents.
- **DocOps Schedules** - Timezone-aware native McQueenyML health checks with bounded local evidence and no worker authority.
- **Sandbox Approvals** - Lab task diffs can be accepted into bounded sample workspaces. Command selections record authorization for a future delegated runner.
- **Simulated Metrics** - Lab-only generated performance heatmaps, resource trends, and chaos stress simulations.

## Key Directories

| Path | Purpose |
|------|---------|
| `server.ts` | Main Express server — all REST API routes and Vite integration |
| `server/harness.ts` | Read-only McQueenyML mission and repository adapter |
| `server/docops-jobs.ts` | Native DocOps API validation and timezone-aware cron calculation |
| `server/paths.ts` | Canonical workspace path containment |
| `server/agents.ts` | Agent task execution, Gemini integration, diff application, Langfuse trace calls |
| `server/db.ts` | JSON file database class, seed data, workspace file initialization |
| `server/langfuse.ts` | LLM trace ingestion to Langfuse (no-op when keys absent, never blocks agent calls) |
| `server/scheduler.ts` | Read-only DocOps check scheduler and local run history |
| `tools/deploy.ps1` | Credential-isolated workstation image build and deployment |
| `src/` | React frontend (App.tsx + 16 feature components) |
| `src/types.ts` | All TypeScript domain interfaces |
| `runtime-state/` | Persisted `db.json` (all state) |
| `workspaces/` | Physical project directories agents operate on |
| `C:/McQueenyML` | Default external source authority; mounted read-only in Docker |
| `Dockerfile` | Multi-stage build (builder → runner) |
| `docker-compose.yml` | Workstation + Langfuse v3 web, worker, and backing services |

## Documentation Index

- [Architecture](architecture.md) — Server design, data flow, frontend structure
- [Agent System](agent-system.md) — Agents, tasks, approvals, workflows, scheduling, Gemini integration
- [API Reference](api-reference.md) — Complete REST endpoint catalog
- [Operations](operations.md) — Deployment, Docker, environment, observability, Langfuse

## For Future Agents

When modifying this codebase:
1. Start with `PLAN.md`, then `server/harness.ts` and `server.ts` to understand the product boundary and API bootstrap.
2. Read `src/types.ts` for the complete domain model.
3. Check `server/db.ts` for seed data and the persistence layer.
4. The DocOps dashboard polls `/api/harness` and `/api/harness/missions` every 15 seconds. Evidence Review reads `/api/harness/reviews` and one validated detail route. Schedules call McQueenyML's native read-only check API. Lab state (tasks, A2A messages, services, workflows) is synchronized every 5 seconds via `syncDynamicData()`. Simulated Metrics polls every 6 seconds and Scheduler every 30 seconds.
5. Agent task execution in `server/agents.ts` has two modes: real Gemini API calls and local simulation fallback. Both must produce proposed diffs that go through the approval workflow. Real Gemini calls are traced to Langfuse via `server/langfuse.ts`.
6. `PLAN.md` documents the strategic direction and hardening backlog. Compose publishes selected ports on all host adapters for `frank:<port>` consumers; keep them behind the host firewall and a trusted network.
