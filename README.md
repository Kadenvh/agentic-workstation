# Containerized Agent Workstation Orchestrator

A high-performance, single-port multi-agent developer workbench featuring real-time task pipelines, MCP (Model Context Protocol) server routing, automated handoffs, an interactive system observability dashboard with chaos engineering stress simulations, and a fully integrated **Langfuse LLM Engineering & Tracing** stack.

This project is fully ready to be cloned, built, and executed on any local target device (such as a local laptop, physical server, virtual machine, or local development board).

---

## 🛠️ System Prerequisites

Before configuring and launching, ensure your target device has the following runtimes installed:

* **Docker & Docker Compose** (Recommended for sandboxed containerized operations)
* **Node.js v20.x or higher** (If running bare-metal without Docker)
* **npm v10.x or higher**
* **Git**

---

## 🚀 Quick Start (Local Cloning & Deployment)

Follow these steps to fetch, configure, and start the system.

### 1. Clone the Repository
Clone the repository from your connected GitHub link to the target device and enter the workspace directory:
```bash
git clone <YOUR_GITHUB_REPO_URL>
cd <REPOSITORY_NAME>
```

### 2. Configure Environment Secrets
The workstation integrates with Gemini models for agentic reasoning, and Langfuse for tracing. Create a local `.env` configuration file from the provided template:
```bash
cp .env.example .env
```

Open the newly created `.env` file and fill in every placeholder — the Gemini API key,
the Langfuse container secrets (`NEXTAUTH_SECRET`, `SALT`), and the
`LANGFUSE_INIT_*` headless-provisioning block. On the first boot of an empty
Langfuse database, the `LANGFUSE_INIT_*` variables create the organization,
project, admin user, and API keypair automatically — no UI signup required.
Set `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` to the same keypair values as
`LANGFUSE_INIT_PROJECT_PUBLIC_KEY` / `LANGFUSE_INIT_PROJECT_SECRET_KEY` and the
workstation traces every real Gemini call into that project from the start.

---

## 🐳 Option A: Standard Deployment via Docker Compose (Recommended)

Docker Compose spins up the complete unified server alongside the **Langfuse v3 LLM Tracing stack** (web console + worker, backed by Postgres, ClickHouse, Redis, and MinIO — v3 is required for OpenTelemetry ingestion at `/api/public/otel`, which Langfuse Python SDK v4+ clients use). All data lives in named Docker volumes and host-mounted folders so your setup remains fully local.

### 1. Build and Run the Stack
Run the following command to compile the Docker images and launch the containers as background daemons:
```bash
docker compose up -d --build
```

### 2. Verify Container Execution
Check if all three services (Workstation, Langfuse, and Postgres) started successfully:
```bash
docker compose ps
```

### 3. Access the Cockpit
Open your browser and navigate to:
* **Workstation UI Dashboard:** [http://localhost:3000](http://localhost:3000)
* **Langfuse Console UI:** [http://localhost:3010](http://localhost:3010)

*Note: Log in to the Langfuse Console with the `LANGFUSE_INIT_USER_EMAIL` / `LANGFUSE_INIT_USER_PASSWORD` credentials from your `.env` — the admin account, project, and API keypair are provisioned headlessly on first boot.*

---

## 💻 Option B: Alternative Bare-Metal Execution (No Docker)

If you prefer to run the server process directly on your host environment without container isolation, follow these commands:

### 1. Install Project Dependencies
```bash
npm install
```

### 2. Run in Development Mode
This launches the server with live TypeScript transpilation via `tsx`:
```bash
npm run dev
```

### 3. Build and Run in Production Mode
Compile the Vite client bundles and CJS server file to production assets, then execute the optimized build:
```bash
npm run build
npm run start
```
The application will now listen on port `3000`.

---

## 🗂️ Persistent Data & Folder Structure

To guarantee that your workstation state, checked-out repositories, and logs survive container teardowns and restarts, Docker binds two critical host-mounted volumes:

| Host Directory Path | Container Destination Path | Purpose |
| :--- | :--- | :--- |
| `./runtime-state` | `/app/runtime-state` | Persists `db.json` which stores all mock project configurations, tasks lists, agent trust ratings, workflow schemas, and transaction histories. |
| `./workspaces` | `/app/workspaces` | The physical folder containing your checked-out repos (e.g. `secure-token-vault`, `data-crawler-service`) and local developer wikis (`wiki/`). |

Both directories are automatically created on your target device's folder tree upon the first launch.

---

## 📈 Observability & Stress Chaos Control

Once active, the workstation actively profiles itself. You can open the **Observability** tab on the unified dashboard to check:

1. **System Performance Heatmap:** A 2D matrix displaying workload levels, response times, and success percentages across your virtual daemon workers (Claude Worker, Codex Worker, NATS Bus, Postgres DB Node).
2. **Resource Consumption Trends:** Interactive Area and Line graphs tracking real-time CPU/RAM allocations.
3. **Chaos Simulation Panel:** An interactive "Chaos Stress" injector that artificial-latencies and spike-loads system workers, allowing you to audit how the orchestration queue recovers from degradation.
