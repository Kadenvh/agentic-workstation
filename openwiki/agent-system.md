# Agent System

This page covers the core domain logic: how agents are configured, how tasks execute, the approval workflow, A2A communication, visual workflows, and the HERMES scheduler.

## Agent Roster

Six agents are seeded in `server/db.ts`. Each has a type, capabilities, an `AgentCard` (trust score, signature, public key), and granular permissions.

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
                                    ↘ (reject) → stays awaiting-approval
```

### Task Modes

The `mode` field controls how much autonomy an agent has:

| Mode | Behavior |
|------|----------|
| `read-only` | Agent can only read files, no proposals |
| `propose-only` | Agent proposes diffs but cannot execute commands |
| `write-approved` | Agent proposes diffs + commands; both require human approval |
| `autonomous-with-bounds` | Full autonomy within configured permission boundaries |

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

### Approval Workflow

After execution, tasks contain `proposedDiffs[]` and `commandApprovals[]`, each with `status: 'pending'`.

**File Diff Approval** (`applyFileDiff` in `server/agents.ts`):
1. Finds the diff by ID within the task.
2. Locates the target file on disk under `workspaces/<project-path>/<diff.file>`.
3. If the file exists and contains the `original` text, replaces it with `modified`.
4. If the file is new or doesn't match, overwrites with `modified` content.
5. Creates parent directories if needed.
6. Sets diff status to `approved`, appends a log entry, and creates a security audit log.

**Command Approval** (`executeApprovedCommand` in `server/agents.ts`):
1. Finds the command by ID within the task.
2. Returns simulated output from a lookup table:
   - `npm run test:crypto` → mock Jest-style test output (3 passing)
   - `node crawler.js` → mock crawler initialization output
   - Any other command → generic sandbox CLI success output
3. Sets task status to `completed`.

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

## HERMES Scheduler (`server/scheduler.ts`)

The scheduler is a background interval that starts on server boot:

- **Tick interval**: 10 seconds
- **Logic**: For each schedule with `status: 'active'`, checks if `nextRun <= now`. If so:
  1. Creates an automated task (`[AUTOMATED]` prefix)
  2. Calls `runAgentTask()` asynchronously
  3. Updates `lastRun` to now and increments `nextRun` by 24 hours
  4. Logs an audit entry

### Seed Schedules

| Schedule | Agent | Cron | Status | Purpose |
|----------|-------|------|--------|---------|
| Daily Code Documentation Indexer | OpenWiki | `0 2 * * *` | active | Daily doc scan and architecture map generation |
| Bi-Hourly Git Conflict Detector | HERMES | `*/120 * * * *` | paused | Git branch health check for drift detection |

Schedules can also be triggered manually via `POST /api/schedules/:id/trigger`, which creates a `[MANUAL SCHEDULE TRIGGER]` task and runs it immediately.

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
