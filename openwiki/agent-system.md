# Agent System

This page covers the Lab domain logic: how agent records are configured, how sandbox tasks execute, the approval workflow, A2A communication, visual workflows, and the separate native DocOps scheduler.

## Agent Roster

Six Lab agent records are seeded in `server/db.ts`. Each has a type, capabilities, an `AgentCard` (trust score, signature, public key), and granular permissions. These records and their authorization labels are workstation experiment state, not proof of a live external executor or McQueenyML authority.

| Agent ID | Name | Type | Auth Status | Key Capabilities |
|----------|------|------|-------------|-----------------|
| `agent-claude` | Claude Code Worker | `claude-code` | `authorized` | Refactoring, debugging, test generation, Git orchestration, security audits |
| `agent-codex` | Codex Orchestrator | `codex` | `mock-mode` | Architecture design, dependency mapping, boilerplate generation |
| `agent-crush` | Crush Agent Client | `crush` | `not-configured` | Docker management, performance profiling, build optimization |
| `agent-hermes` | HERMES Automation Core | `hermes` | `authorized` | Cron automation, event listeners, system recovery, log auditing |
| `agent-openwiki` | OpenWiki Doc Worker | `openwiki` | `authorized` | Markdown generation, UML mapping, code comment auditing |
| `agent-wiki` | Wiki Markdown Engine | `wiki-worker` | `authorized` | Local wiki rendering, markdown persistence, knowledge linking |

### Permissions Model

Each agent has a `permissions` object:

```typescript
{
  allowShellCommands: boolean;
  allowNetworkAccess: boolean;
  allowFileWrite: boolean;
  mcpProfileId: string;  // links to an MCPProfile
}
```

For example, `agent-codex` has `allowShellCommands: false` and uses the `profile-strict` MCP profile (read-only + HTTP fetch only), while `agent-claude` has full shell access and uses `profile-standard`.

### Agent Cards

Agents with `authStatus: 'authorized'` have an `AgentCard` containing:
- **`trustScore`** — numeric rating (94–99 in seed data)
- **`rating`** — text label ("Excellent", "High", "Exceptional")
- **`costPerToken`** — pricing string
- **`signature`** / **`publicKey`** — simulated cryptographic identity for A2A handshakes
- **`capabilities`** — machine-readable skill tags

## Task Lifecycle

Tasks are the central unit of work. Defined in `src/types.ts`:

```
pending → running → awaiting-approval → completed
                                    ↘ (final reject) → paused
```

### Task Modes

The `mode` field controls how much autonomy an agent has:

| Mode | Behavior |
|------|----------|
| `read-only` | Agent can only read files, no proposals |
| `propose-only` | Agent proposes diffs but cannot execute commands |
| `write-approved` | Agent proposes diffs + commands; both require human approval |
| `autonomous-with-bounds` | Full autonomy within configured permission boundaries |

### Multi-Agent Workflow Archetypes

The task creation form in `TaskConsole.tsx` offers three workflow archetypes that modify the task description with orchestration metadata:

| Archetype | Behavior |
|-----------|----------|
| `single` | Standard single-agent task (default) |
| `planner-executor` | Prepends `[Planner/Executor Orchestration]` — Codex maps the file tree and writes specs, Claude executes code |
| `critic-reviewer` | Prepends `[Critic/Reviewer Orchestration]` — Claude writes code drafts, Codex peer-reviews, OpenWiki summarizes change logs |

These archetypes are client-side description modifiers only; the server treats all task types identically. The orchestration pattern is embedded in the task description for the Gemini model to interpret.

### Task Execution (`server/agents.ts`)

The `runAgentTask(taskId)` function is the core execution path:

1. **Load context** — fetches the task, agent, and project from the database.
2. **Update status** — sets task to `running`, appends boot/policy/MCP logs.
3. **Scan files** — recursively reads the project workspace (capped at 10,000 chars per file, skips `node_modules`, `.git`, `dist`).
4. **Execute** — two paths:

#### Real Gemini Mode

When `GEMINI_API_KEY` is set and the agent's `authStatus` is not `mock-mode`:

- Sends a structured prompt to `models/gemini-3.5-flash` with the full file context.
- Uses a JSON response schema (`Type.OBJECT`) requiring: `thoughtProcess`, `proposedDiffs[]`, `recommendedCommand`, `resultSummary`.
- After the Gemini response, calls `traceGeneration()` from `server/langfuse.ts` (fire-and-forget, `void`) to send the trace + generation pair to Langfuse — includes model name, prompt, response text, token usage counts, and metadata (taskId, taskTitle, project). This is a no-op when Langfuse keys are not configured.
- Parses the response into `proposedDiffs` and `commandApprovals`.
- Sets task status to `awaiting-approval`.

If the Gemini call fails, it falls back to simulation mode.

#### Simulation Mode

When no API key is present or the agent is in `mock-mode`:

- Waits 2 seconds (simulated processing).
- Calls `fallbackLocalSimulation()` which generates context-appropriate diffs:
  - Crypto-related tasks → proposes salt rotation changes in `src/utils/crypto.ts`
  - Crawler/scraper tasks → proposes retry logic in `crawler.js`
- Produces mock command recommendations (e.g., `npm run test:crypto`).

### Crew Evidence Review

The primary `Evidence Review` surface is separate from the task pipeline below. It reads the latest
mission-projected Crew results from `reports/crew-runs/<worker>/` through `HarnessAdapter`. These
results provide summaries, recommendations, validation records, and reports, but no target path,
reviewed baseline, or patch. The UI therefore provides inspection only and never fabricates an
approve/apply action from narrative evidence.

### Lab Approval Workflow

After execution, tasks contain `proposedDiffs[]` and `commandApprovals[]`, each with `status: 'pending'`.

**File Diff Approval** (`applyFileDiff` in `server/agents.ts`):
1. Finds the diff by ID within the task.
2. Resolves the target under `workspaces/<project-path>` and rejects traversal or symlink escapes.
3. If the file exists and still contains the reviewed `original` text, replaces it with `modified`.
4. Rejects the operation when the baseline changed, or when a proposed new file now exists.
5. Creates parent directories if needed.
6. Sets diff status to `approved`, appends a log entry, and creates a security audit log.

**Command Approval** (`executeApprovedCommand` in `server/agents.ts`):
1. Finds the command by ID within the task.
2. Records authorization in the task and audit ledger.
3. Returns an explicit deferred-execution result. No command process is started because no delegated runner is attached.

Rejecting either diffs or commands sets their status to `rejected` and logs a warning-level audit entry.

## A2A Communication

Agents communicate via messages stored in the database. The `A2AMessage` type supports:

- **Types**: `request`, `response`, `delegate`, `status_update`
- **Artifacts**: optional file attachments with `{ name, content, type }`

Seed data shows Codex delegating to Claude with an architecture spec artifact, and Claude responding with a status update. A2A handshakes are also simulated during workflow `handoff` steps (see below).

## Workflows

Workflows are multi-step visual pipelines defined in `src/types.ts`. Each `Workflow` contains an array of `WorkflowStep` objects.

### Step Types

| Type | Behavior in `trigger` endpoint |
|------|-------------------------------|
| `sequential` | Executes and advances to `nextStepIds` |
| `parallel` | Logs thread splitting (Thread-A spawn) |
| `conditional` | Evaluates `condition` (field/operator/value), branches to `trueNextStepId` or `falseNextStepId` |
| `handoff` | Simulates A2A key exchange — logs signature verification, handshake acceptance |

### Workflow Trigger (`server.ts` — `POST /api/workflows/:id/trigger`)

1. Creates a new task with `[WF]` prefix in the title.
2. Steps through the pipeline with 4-second `setTimeout` delays between steps.
3. Appends detailed logs for each step type (handoff signatures, conditional branching, parallel splits).
4. On completion, marks the task as `completed` with "pipeline finished" logs.

The visual workflow designer is in `src/components/WorkflowComposer.tsx` (53KB, the largest component), which uses D3 for node-graph rendering.

## DocOps Scheduler (`server/scheduler.ts`)

The scheduler is a read-only DocOps health runner that starts on server boot:

- **Tick interval**: 10 seconds
- **Cron semantics**: `cron-parser` calculates the next occurrence using each schedule's IANA timezone.
- **Execution**: `server/docops-jobs.ts` calls McQueenyML's native
  `GET /api/agents/docops-check` endpoint and validates its response.
- **Mutation boundary**: A result is rejected unless it proves an empty changed-file set and
  false source, evidence, database, git, and GitHub write flags.
- **Persistence**: The workstation records running/completed state and keeps the 12 newest
  results in `runtime-state/db.json`.
- **Concurrency**: A schedule cannot overlap itself. A concurrent manual trigger returns HTTP 409.

The scheduler does not create `Task` records, call `runAgentTask()`, invoke Crew workers, or
write to the mounted McQueenyML checkout.

### Seed Schedules

| Schedule | Cron | Default timezone | Status | Purpose |
|----------|------|------------------|--------|---------|
| DocOps strict health check | `0 8 * * *` | `America/Chicago` | active | Native strict DocOps checks with local evidence history |

Schedules can also be triggered manually via `POST /api/schedules/:id/trigger`. The request
waits for the native check and returns the recorded run; it does not dispatch an agent task.

## MCP (Model Context Protocol)

### Servers

Three MCP servers are seeded:

| Server | Image | Tools |
|--------|-------|-------|
| Filesystem-MCP | `mcp/filesystem-server:latest` | `read_file`, `write_file`, `search_grep` |
| Shell-Orchestration-MCP | `mcp/shell-server:latest` | `execute_command` |
| Network-Fetch-MCP | `mcp/fetch-server:latest` | `http_get` |

### Profiles

Profiles control which tools an agent can access:

| Profile | Servers | Allowed Tools | Use Case |
|---------|---------|---------------|----------|
| `profile-standard` | All 3 | All tools | Full workspace access with approval gates |
| `profile-strict` | FS + Fetch | `read_file`, `search_grep`, `http_get` | Read-only, no shell |
| `profile-local` | FS only | `read_file`, `write_file`, `search_grep` | Fully offline, no network |

The `POST /api/mcp/test` endpoint simulates tool calls — `read_file` returns mock file content, `http_get` returns a mock GitHub API response. Results are logged to the profile's `callLogs` array.
