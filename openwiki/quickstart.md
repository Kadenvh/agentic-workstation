# Containerized Agent Workstation — Quickstart

## What Is This?

The **Containerized Agent Workstation Orchestrator** is a browser-based GUI and runtime for orchestrating multiple AI coding agents. It provides a single-port unified server that combines a React dashboard, a REST API, a JSON-backed state database, an agent task pipeline with approval gates, MCP (Model Context Protocol) server routing, agent-to-agent (A2A) communication, visual workflow composition, automated scheduling, and an observability dashboard with chaos engineering simulations.

The system integrates with **Google Gemini** for real LLM-powered code synthesis and **Langfuse** for LLM tracing and observability. When no API key is configured, it falls back to a high-fidelity simulation mode that produces realistic proposed diffs and command outputs.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Express.js (TypeScript, compiled via esbuild) |
| Frontend | React 19 + Vite 6 + Tailwind CSS 4 |
| AI Engine | `@google/genai` (Gemini API) |
| State Storage | JSON file (`runtime-state/db.json`) |
| Tracing | Langfuse (self-hosted via Docker Compose) |
| Visualization | Recharts, D3.js |
| Deployment | Docker Compose (workstation + Langfuse + Postgres) |

## How to Run

### Docker (Recommended)

```bash
cp .env.example .env
# Edit .env with your GEMINI_API_KEY and Langfuse secrets
docker compose up -d --build
```

- **Workstation UI:** http://localhost:3000
- **Langfuse Console:** http://localhost:3010

### Bare Metal

```bash
npm install
npm run dev      # Development with live TSX transpilation
# or
npm run build && npm run start   # Production build
```

The server listens on port **3000** in both modes.

## Core Concepts

- **Agents** — Virtual coding agents (Claude Code, Codex, Crush, HERMES, OpenWiki, Wiki) each with permissions, trust scores, and MCP profiles.
- **Tasks** — Units of work assigned to an agent on a project. Tasks progress through a lifecycle with approval gates before file mutations or command execution.
- **MCP Servers & Profiles** — Model Context Protocol servers provide tools (file read/write, shell execution, HTTP fetch). Profiles bundle allowed tools per agent.
- **A2A Messages** — Agent-to-agent communication channel for delegation, status updates, and handoffs.
- **Workflows** — Multi-step visual pipelines combining sequential, parallel, conditional, and handoff steps across multiple agents.
- **Scheduler (HERMES)** — Background automation engine that triggers scheduled tasks on a cron-like interval.
- **Approval Center** — Where proposed file diffs and shell commands await human approval before being applied to disk.
- **Observability** — Real-time metrics, performance heatmaps, and chaos engineering stress simulations.

## Key Directories

| Path | Purpose |
|------|---------|
| `server.ts` | Main Express server — all REST API routes and Vite integration |
| `server/agents.ts` | Agent task execution, Gemini integration, diff application |
| `server/db.ts` | JSON file database class, seed data, workspace file initialization |
| `server/scheduler.ts` | HERMES background scheduler |
| `src/` | React frontend (App.tsx + 14 feature components) |
| `src/types.ts` | All TypeScript domain interfaces |
| `runtime-state/` | Persisted `db.json` (all state) |
| `workspaces/` | Physical project directories agents operate on |
| `Dockerfile` | Multi-stage build (builder → runner) |
| `docker-compose.yml` | Workstation + Langfuse + Postgres stack |

## Documentation Index

- [Architecture](architecture.md) — Server design, data flow, frontend structure
- [Agent System](agent-system.md) — Agents, tasks, approvals, workflows, scheduling, Gemini integration
- [API Reference](api-reference.md) — Complete REST endpoint catalog
- [Operations](operations.md) — Deployment, Docker, environment, observability, Langfuse

## For Future Agents

When modifying this codebase:
1. Start with `server.ts` to understand all API routes and the server bootstrap.
2. Read `src/types.ts` for the complete domain model.
3. Check `server/db.ts` for seed data and the persistence layer.
4. The frontend polls `/api/tasks`, `/api/a2a/messages`, `/api/metrics`, `/api/services`, and `/api/workflows` every 5 seconds — changes to those endpoints affect real-time UI updates.
5. Agent task execution in `server/agents.ts` has two modes: real Gemini API calls and local simulation fallback. Both must produce proposed diffs that go through the approval workflow.
