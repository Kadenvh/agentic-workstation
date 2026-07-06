# Containerized Agent Workstation Orchestrator

A high-performance, single-port multi-agent developer workbench featuring real-time task pipelines, MCP (Model Context Protocol) server routing, automated handoffs, and an interactive system observability dashboard with chaos engineering stress simulations.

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
The workstation integrates with Gemini models for agentic reasoning and file execution. Create a local `.env` configuration file from the provided template:
```bash
cp .env.example .env
```

Open the newly created `.env` file and insert your API keys:
```env
# Google AI Studio / Gemini API Secret Key
GEMINI_API_KEY="AIzaSyYourActualGeminiAPIKeyHere"

# Self-referential URL where this service will be accessed locally
APP_URL="http://localhost:3000"
```

---

## 🐳 Option A: Standard Deployment via Docker Compose (Recommended)

Docker Compose is the absolute best way to run the workstation. It spins up the complete unified server with isolated mounts so all agent checkouts remain local and safe on your physical machine.

### 1. Build and Run the Stack
Run the following command to compile the Docker image and launch the container as a background daemon:
```bash
docker compose up -d --build
```

### 2. Verify Container Execution
Check if the service started successfully and is listening on the host interface:
```bash
docker compose ps
```

### 3. Access the Cockpit
Open your browser and navigate to:
* **UI Workstation Panel:** `http://localhost:3000`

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
