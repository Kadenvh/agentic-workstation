import fs from 'fs';
import path from 'path';
import { Project, Agent, Task, MCPServer, MCPProfile, ScheduledTask, ContainerService, AuditLog, A2AMessage, Workflow, WorkflowStep } from '../src/types';

const STATE_DIR = path.join(process.cwd(), 'runtime-state');
const DB_FILE = path.join(STATE_DIR, 'db.json');
const WORKSPACES_DIR = path.join(process.cwd(), 'workspaces');

// Ensure directories exist
if (!fs.existsSync(STATE_DIR)) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
}
if (!fs.existsSync(WORKSPACES_DIR)) {
  fs.mkdirSync(WORKSPACES_DIR, { recursive: true });
}

// Initial Data Generators
const initialProjects: Project[] = [
  {
    id: 'proj-1',
    name: 'Secure Token Vault',
    description: 'A containerized microservice for encrypting and rotating sensitive token payloads. Integrates with Docker secrets.',
    path: 'secure-token-vault',
    gitStatus: {
      clean: false,
      behind: 1,
      ahead: 0,
      untracked: ['src/utils/crypto.ts'],
      modified: ['src/vault.ts', 'package.json'],
      staged: []
    },
    branch: 'feature/token-rotation',
    commitHash: '8f7a9d2c1e4b3f5a0d6c8e9f',
    remoteUrl: 'git@github.com:agent-workstation/secure-token-vault.git',
    lastActivity: '2026-07-05T22:15:00-07:00'
  },
  {
    id: 'proj-2',
    name: 'Data Crawler Service',
    description: 'A robust Node.js worker that scrapes and structures API responses, feeding a local vector indexing store.',
    path: 'data-crawler-service',
    gitStatus: {
      clean: true,
      behind: 0,
      ahead: 2,
      untracked: [],
      modified: [],
      staged: []
    },
    branch: 'main',
    commitHash: 'a1b2c3d4e5f60718293a4b5c',
    remoteUrl: 'git@github.com:agent-workstation/data-crawler-service.git',
    lastActivity: '2026-07-06T00:00:10-07:00'
  }
];

const initialAgents: Agent[] = [
  {
    id: 'agent-claude',
    name: 'Claude Code Worker',
    type: 'claude-code',
    description: 'Anthropic\'s high-agentic CLI client operating inside a secure container sandbox. Highly skilled at surgical refactoring, testing, and Git operations.',
    icon: 'Bot',
    status: 'idle',
    capabilities: ['Codebase Refactoring', 'Interactive Debugging', 'Test Generation', 'Git Orchestration', 'Vulnerability Audits'],
    authStatus: 'authorized',
    agentCard: {
      id: 'ac-claude',
      agentId: 'agent-claude',
      trustScore: 98,
      rating: 'Excellent',
      costPerToken: '$0.015 / $0.075',
      isA2AEnabled: true,
      signature: 'sig_claude_9f7d2e8c1b4a0011ee',
      publicKey: 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAACAQDC...',
      capabilities: ['refactoring', 'testing', 'security-audit']
    },
    permissions: {
      allowShellCommands: true,
      allowNetworkAccess: true,
      allowFileWrite: true,
      mcpProfileId: 'profile-standard'
    }
  },
  {
    id: 'agent-codex',
    name: 'Codex Orchestrator',
    type: 'codex',
    description: 'OpenAI Codex-powered workspace planner. Outstanding at planning structural architectures and compiling dynamic dependency trees.',
    icon: 'Cpu',
    status: 'idle',
    capabilities: ['Architecture Design', 'Dependency Mapping', 'Boilerplate Generation', 'API Schema Validation'],
    authStatus: 'mock-mode',
    agentCard: {
      id: 'ac-codex',
      agentId: 'agent-codex',
      trustScore: 94,
      rating: 'High',
      costPerToken: '$0.010 / $0.030',
      isA2AEnabled: true,
      signature: 'sig_codex_7a2b9f3d1e0c4518ff',
      publicKey: 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAACAQDE...',
      capabilities: ['planning', 'scaffolding']
    },
    permissions: {
      allowShellCommands: false,
      allowNetworkAccess: true,
      allowFileWrite: true,
      mcpProfileId: 'profile-strict'
    }
  },
  {
    id: 'agent-crush',
    name: 'Crush Agent Client',
    type: 'crush',
    description: 'A Crush-compatible high-performance local coding agent. Optimizes container configurations and handles parallel shell operations.',
    icon: 'Zap',
    status: 'offline',
    capabilities: ['Docker Management', 'Performance Profiling', 'Build Chain Optimization'],
    authStatus: 'not-configured',
    permissions: {
      allowShellCommands: true,
      allowNetworkAccess: false,
      allowFileWrite: true,
      mcpProfileId: 'profile-local'
    }
  },
  {
    id: 'agent-hermes',
    name: 'HERMES Automation Core',
    type: 'hermes',
    description: 'Background scheduling and cron supervisor. Reacts to system events, triggers regression pipelines, and handles auto-recovery tasks.',
    icon: 'Calendar',
    status: 'idle',
    capabilities: ['Cron Automation', 'Event Listeners', 'System Recovery', 'Log Auditing'],
    authStatus: 'authorized',
    agentCard: {
      id: 'ac-hermes',
      agentId: 'agent-hermes',
      trustScore: 99,
      rating: 'Exceptional',
      costPerToken: '$0.002 / $0.008',
      isA2AEnabled: true,
      signature: 'sig_hermes_001e7d8c3b9a2c14dd',
      publicKey: 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAACAQDF...',
      capabilities: ['automation', 'cron', 'recovery']
    },
    permissions: {
      allowShellCommands: true,
      allowNetworkAccess: true,
      allowFileWrite: true,
      mcpProfileId: 'profile-standard'
    }
  },
  {
    id: 'agent-openwiki',
    name: 'OpenWiki Doc Worker',
    type: 'openwiki',
    description: 'A documentation pipeline agent. Automatically scans workspaces, parses markdown files, indexes READMEs, and generates code summaries.',
    icon: 'BookOpen',
    status: 'idle',
    capabilities: ['Markdown Document Generation', 'UML Diagram Mapping', 'Code Comments Audit', 'Index Syncing'],
    authStatus: 'authorized',
    permissions: {
      allowShellCommands: false,
      allowNetworkAccess: false,
      allowFileWrite: true,
      mcpProfileId: 'profile-local'
    }
  },
  {
    id: 'agent-wiki',
    name: 'Wiki Markdown Engine',
    type: 'wiki-worker',
    description: 'A light, local-first piki-inspired Markdown server that hosts the local workstation wiki pages in `/workspaces/wiki/`.',
    icon: 'FileText',
    status: 'idle',
    capabilities: ['Local Wiki Rendering', 'Markdown Persistence', 'Knowledge Linking'],
    authStatus: 'authorized',
    permissions: {
      allowShellCommands: false,
      allowNetworkAccess: false,
      allowFileWrite: true,
      mcpProfileId: 'profile-local'
    }
  }
];

const initialMCPServers: MCPServer[] = [
  {
    id: 'mcp-fs',
    name: 'Filesystem-MCP',
    image: 'mcp/filesystem-server:latest',
    status: 'running',
    tools: [
      { name: 'read_file', description: 'Read a file\'s complete text from the workspace path', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
      { name: 'write_file', description: 'Write or overwrite text inside a file in the workspace', inputSchema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } },
      { name: 'search_grep', description: 'Search matching regex patterns recursively in files', inputSchema: { type: 'object', properties: { pattern: { type: 'string' } }, required: ['pattern'] } }
    ],
    profiles: ['profile-standard', 'profile-strict', 'profile-local'],
    healthcheck: 'healthy (up 4 hours)',
    logs: [
      '[Filesystem-MCP] Initialized connection to workspace path: /workspaces',
      '[Filesystem-MCP] Server listening on stdin/stdout',
      '[Filesystem-MCP] Received initialization ping'
    ],
    ports: []
  },
  {
    id: 'mcp-shell',
    name: 'Shell-Orchestration-MCP',
    image: 'mcp/shell-server:latest',
    status: 'running',
    tools: [
      { name: 'execute_command', description: 'Run a shell command inside the docker container sandbox', inputSchema: { type: 'object', properties: { command: { type: 'string' }, timeout_ms: { type: 'number' } }, required: ['command'] } }
    ],
    profiles: ['profile-standard'],
    healthcheck: 'healthy (up 2 hours)',
    logs: [
      '[Shell-MCP] Initialized shell environment bash v5.1',
      '[Shell-MCP] Command whitelist loaded: npm, git, node, python, go',
      '[Shell-MCP] Connection open on channel tcp:5005'
    ],
    ports: ['5005:5005']
  },
  {
    id: 'mcp-fetch',
    name: 'Network-Fetch-MCP',
    image: 'mcp/fetch-server:latest',
    status: 'running',
    tools: [
      { name: 'http_get', description: 'Execute a secure GET request to an external API endpoint with headers', inputSchema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } }
    ],
    profiles: ['profile-standard', 'profile-strict'],
    healthcheck: 'healthy (up 10 hours)',
    logs: [
      '[Fetch-MCP] Proxy server initialized with safety filters',
      '[Fetch-MCP] Blocklist contains RFC-1918 private IPs'
    ],
    ports: []
  }
];

const initialMCPProfiles: MCPProfile[] = [
  {
    id: 'profile-standard',
    name: 'Standard Workspace Profile',
    description: 'Enables safe filesystem and network operations. Requires manual approval gates for command-line tool triggers.',
    servers: ['mcp-fs', 'mcp-fetch', 'mcp-shell'],
    allowedTools: ['read_file', 'write_file', 'search_grep', 'http_get', 'execute_command'],
    callLogs: [
      { timestamp: '2026-07-06T00:00:05-07:00', serverId: 'mcp-fs', tool: 'read_file', args: '{"path":"package.json"}', status: 'success', durationMs: 12 },
      { timestamp: '2026-07-06T00:00:15-07:00', serverId: 'mcp-fetch', tool: 'http_get', args: '{"url":"https://api.github.com/repos/node/node"}', status: 'success', durationMs: 245 }
    ]
  },
  {
    id: 'profile-strict',
    name: 'Strict No-Shell Profile',
    description: 'Locks out terminal actions. Restricts the agent to read-only views and standard HTTP queries.',
    servers: ['mcp-fs', 'mcp-fetch'],
    allowedTools: ['read_file', 'search_grep', 'http_get'],
    callLogs: []
  },
  {
    id: 'profile-local',
    name: 'Offline Local-Only Profile',
    description: 'Completely disables outbound network queries. Prevents telemetry leaks from proprietary source code.',
    servers: ['mcp-fs'],
    allowedTools: ['read_file', 'write_file', 'search_grep'],
    callLogs: []
  }
];

const initialContainerServices: ContainerService[] = [
  {
    id: 'svc-gui',
    name: 'gui-web',
    description: 'The React control panel providing workspace explorers, approvals routing, logs triggers, and network security profiles.',
    image: 'workspace/gui-web:latest',
    status: 'running',
    ports: ['3000:3000'],
    volumes: ['runtime-config', 'workspace-data'],
    env: [{ key: 'NODE_ENV', value: 'production', isSecret: false }],
    logs: [
      'gui-web | Serving static client bundle on port 3000',
      'gui-web | Client container connected to runtime-api gateway successfully'
    ],
    health: 'healthy',
    cpu: '0.4%',
    memory: '45 MB',
    dependencies: ['svc-api']
  },
  {
    id: 'svc-api',
    name: 'runtime-api',
    description: 'The Axum/Rust (simulated Express) orchestration engine routing events, auditing actions, and invoking LLM code modifications.',
    image: 'workspace/runtime-api:latest',
    status: 'running',
    ports: ['3001:3001'],
    volumes: ['runtime-config', 'runtime-state', 'runtime-logs', 'workspace-data'],
    env: [
      { key: 'PORT', value: '3000', isSecret: false },
      { key: 'GEMINI_API_KEY', value: '******', isSecret: true },
      { key: 'APP_URL', value: 'http://localhost:3000', isSecret: false }
    ],
    logs: [
      'runtime-api | Listening on address 0.0.0.0:3000',
      'runtime-api | DB engine initialized from state path: /runtime-state/db.json',
      'runtime-api | Policy validator loaded 4 structural rule arrays'
    ],
    health: 'healthy',
    cpu: '1.2%',
    memory: '12 MB',
    dependencies: ['svc-postgres', 'svc-eventbus']
  },
  {
    id: 'svc-postgres',
    name: 'postgres-db',
    description: 'Metadata store tracking project branches, schedules lists, approval flows, and trace events chronologies.',
    image: 'postgres:15-alpine',
    status: 'running',
    ports: ['5432:5432'],
    volumes: ['postgres-data'],
    env: [{ key: 'POSTGRES_DB', value: 'agent_workstation', isSecret: false }],
    logs: [
      'postgres-db | Listening on socket: /var/run/postgresql/.s.PGSQL.5432',
      'postgres-db | Database system is ready to accept connections'
    ],
    health: 'healthy',
    cpu: '0.1%',
    memory: '28 MB',
    dependencies: []
  },
  {
    id: 'svc-eventbus',
    name: 'nats-bus',
    description: 'Real-time pub-sub streaming micro-system synchronizing UI state with worker actions and output feeds.',
    image: 'nats:2.9-alpine',
    status: 'running',
    ports: ['4222:4222'],
    volumes: ['eventbus-data'],
    env: [],
    logs: [
      'nats-bus | Listening for client connections on 0.0.0.0:4222',
      'nats-bus | Server is ready'
    ],
    health: 'healthy',
    cpu: '0.0%',
    memory: '8 MB',
    dependencies: []
  },
  {
    id: 'svc-claude',
    name: 'claude-code-worker',
    description: 'Container executing Claude Code CLI commands, fully bounded by volume configurations.',
    image: 'agent/claude-worker:v1.2',
    status: 'running',
    ports: [],
    volumes: ['claude-home', 'workspace-data', 'mcp-config'],
    env: [{ key: 'CLAUDE_LOG_LEVEL', value: 'debug', isSecret: false }],
    logs: [
      'claude-code-worker | CLI framework mounted under /usr/local/bin',
      'claude-code-worker | Volume mount /home/agent/.claude successfully resolved'
    ],
    health: 'healthy',
    cpu: '0.0%',
    memory: '15 MB',
    dependencies: ['svc-api']
  }
];

const initialSchedules: ScheduledTask[] = [
  {
    id: 'schedule-docops-strict',
    title: 'DocOps strict health check',
    description: 'Runs native McQueenyML DocOps checks through the read-only API contract.',
    cronExpression: '0 8 * * *',
    timezone: process.env.DOCOPS_SCHEDULE_TIMEZONE || 'America/Chicago',
    status: 'active',
    job: { kind: 'docops-check', strict: true },
    history: []
  }
];

function createInitialSchedules(): ScheduledTask[] {
  return initialSchedules.map(schedule => ({
    ...schedule,
    job: { ...schedule.job },
    history: []
  }));
}

function normalizeSchedules(value: unknown): ScheduledTask[] {
  if (!Array.isArray(value)) return createInitialSchedules();
  const schedules = value.filter((item): item is ScheduledTask => {
    if (!item || typeof item !== 'object') return false;
    const schedule = item as Partial<ScheduledTask>;
    return typeof schedule.id === 'string'
      && typeof schedule.title === 'string'
      && typeof schedule.description === 'string'
      && typeof schedule.cronExpression === 'string'
      && typeof schedule.timezone === 'string'
      && (schedule.status === 'active' || schedule.status === 'paused')
      && schedule.job?.kind === 'docops-check'
      && typeof schedule.job.strict === 'boolean';
  }).map(schedule => ({
    ...schedule,
    history: Array.isArray(schedule.history) ? schedule.history.slice(0, 12) : []
  }));
  return schedules.length > 0 ? schedules : createInitialSchedules();
}

const initialAuditLogs: AuditLog[] = [
  {
    id: 'log-1',
    timestamp: '2026-07-06T00:00:01-07:00',
    level: 'info',
    category: 'auth',
    message: 'User logged into workstation dashboard from 127.0.0.1'
  },
  {
    id: 'log-2',
    timestamp: '2026-07-06T00:00:10-07:00',
    level: 'security',
    category: 'policy',
    message: 'Policy engine loaded network rules block list'
  },
  {
    id: 'log-3',
    timestamp: '2026-07-06T00:00:15-07:00',
    level: 'info',
    category: 'workspace',
    message: 'Project workspace indexed: secure-token-vault'
  },
  {
    id: 'log-4',
    timestamp: '2026-07-06T00:00:20-07:00',
    level: 'security',
    category: 'policy',
    message: 'Redacted potential API key string match inside tool call parameters',
    details: 'Call target mcp-fs:read_file with parameter path=.env. Redacted string: GEMINI_API_KEY="..."'
  }
];

const initialTasks: Task[] = [
  {
    id: 'task-1',
    projectId: 'proj-1',
    title: 'Implement Cryptographic Rotation Logic',
    description: 'Propose cryptographic rotating encryption salt changes in crypto.ts. Associate actions with safety checks.',
    agentId: 'agent-claude',
    status: 'awaiting-approval',
    mode: 'write-approved',
    mcpProfileId: 'profile-standard',
    createdTime: '2026-07-05T23:50:00-07:00',
    updatedTime: '2026-07-06T00:01:00-07:00',
    logs: [
      '[Claude Code] Starting task: Implement Cryptographic Rotation Logic',
      '[Claude Code] Calling MCP Tool: search_grep with pattern "rotation"',
      '[Claude Code] Scanning cryptographic helpers in /workspaces/secure-token-vault/src/utils/crypto.ts',
      '[Claude Code] Analyzing algorithm definitions...',
      '[Claude Code] Proposing changes in crypto.ts. Written to file draft. Awaiting user approval.'
    ],
    proposedDiffs: [
      {
        id: 'diff-1',
        file: 'src/utils/crypto.ts',
        original: `// Legacy cryptographic token generator
export function generateToken(payload: any): string {
  const salt = "STATIC_SYSTEM_SALT_REPLACE_ME_SECURE";
  return encryptPayload(payload, salt);
}`,
        modified: `// Cryptographically secure rotating token generator
import crypto from 'crypto';

export function generateToken(payload: any, epochSalt?: string): string {
  // Rotate salt per cryptographic epoch or fall back to high-entropy runtime random bytes
  const salt = epochSalt || crypto.randomBytes(32).toString('hex');
  return encryptPayload(payload, salt);
}`,
        status: 'pending'
      }
    ],
    commandApprovals: [
      {
        id: 'cmd-1',
        command: 'npm run test:crypto',
        status: 'pending'
      }
    ],
    result: 'Changes staged. Pending validation of salt generator code and test run authorization.'
  }
];

const initialA2AMessages: A2AMessage[] = [
  {
    id: 'a2a-1',
    timestamp: '2026-07-05T23:55:00-07:00',
    fromAgent: 'agent-codex',
    toAgent: 'agent-claude',
    type: 'delegate',
    content: 'Please implement cryptographically secure rotating encryption salts inside crypto.ts. Standard algorithms required: AES-GCM-256.',
    artifacts: [
      {
        name: 'architecture_spec.md',
        content: '# AES-GCM Rotating Key Specifications\n\n1. Key size: 256 bits\n2. Initialization Vector: 12-byte cryptographically secure random bytes\n3. Salt: rotated on 24-hour schedules.',
        type: 'markdown'
      }
    ]
  },
  {
    id: 'a2a-2',
    timestamp: '2026-07-05T23:57:15-07:00',
    fromAgent: 'agent-claude',
    toAgent: 'agent-codex',
    type: 'status_update',
    content: 'Scanning workspace files. Found files: `src/vault.ts`, `src/utils/crypto.ts` (untracked). Proposing key generation block change.'
  }
];

const initialWorkflows: Workflow[] = [
  {
    id: 'wf-1',
    name: 'Smart Refactoring & Verification',
    description: 'Scans secure-token-vault for deprecated crypto modules, proposes rotating salts, runs regression tests, and logs to wiki on success.',
    version: 1,
    projectId: 'proj-1',
    startStepId: 'step-1',
    steps: [
      {
        id: 'step-1',
        name: 'Workspace Scan & Plan',
        type: 'sequential',
        agentId: 'agent-codex',
        mcpProfileId: 'profile-strict',
        description: 'Codex reads file tree, indexes package.json scripts, and designs rotating key interface specifications.',
        nextStepIds: ['step-2'],
        position: { x: 50, y: 150 }
      },
      {
        id: 'step-2',
        name: 'Code Implementation',
        type: 'handoff',
        agentId: 'agent-claude',
        mcpProfileId: 'profile-standard',
        description: 'Codex hands off specifications via A2A router. Claude implements secure rotating key generator inside crypto.ts.',
        nextStepIds: ['step-3'],
        position: { x: 300, y: 150 }
      },
      {
        id: 'step-3',
        name: 'Unit Regression Test Run',
        type: 'conditional',
        agentId: 'agent-hermes',
        mcpProfileId: 'profile-standard',
        description: 'Hermes triggers Docker container npm run test:crypto. Checks exit status of the test suite.',
        condition: {
          field: 'test_exit_code',
          operator: 'equals',
          value: '0',
          trueNextStepId: 'step-4a',
          falseNextStepId: 'step-4b'
        },
        position: { x: 550, y: 150 }
      },
      {
        id: 'step-4a',
        name: 'Generate Documentation Wiki',
        type: 'sequential',
        agentId: 'agent-openwiki',
        mcpProfileId: 'profile-local',
        description: 'Wiki doc worker scans successful commit, structures markdown API references, and appends into Automations Index.',
        nextStepIds: [],
        position: { x: 800, y: 50 }
      },
      {
        id: 'step-4b',
        name: 'Error Alert & Revert',
        type: 'sequential',
        agentId: 'agent-claude',
        mcpProfileId: 'profile-standard',
        description: 'Tests failed. Claude analyzes runner logs, triggers recovery fallback, and flags error state to user cockpit.',
        nextStepIds: [],
        position: { x: 800, y: 250 }
      }
    ],
    createdTime: '2026-07-06T00:00:00-07:00',
    updatedTime: '2026-07-06T00:00:00-07:00'
  }
];


// Seed workspace files so they can be browsed and edited natively by the agent!
function seedWorkspaceFiles() {
  const proj1Dir = path.join(WORKSPACES_DIR, 'secure-token-vault');
  const proj2Dir = path.join(WORKSPACES_DIR, 'data-crawler-service');
  const wikiDir = path.join(WORKSPACES_DIR, 'wiki');

  if (!fs.existsSync(proj1Dir)) fs.mkdirSync(proj1Dir, { recursive: true });
  if (!fs.existsSync(path.join(proj1Dir, 'src', 'utils'))) {
    fs.mkdirSync(path.join(proj1Dir, 'src', 'utils'), { recursive: true });
  }
  if (!fs.existsSync(proj2Dir)) fs.mkdirSync(proj2Dir, { recursive: true });
  if (!fs.existsSync(wikiDir)) fs.mkdirSync(wikiDir, { recursive: true });

  // Create mock vault.ts
  fs.writeFileSync(path.join(proj1Dir, 'src', 'vault.ts'), `// Secure Token Vault Main File
import { generateToken } from './utils/crypto';

export class TokenVault {
  private activeTokens: Map<string, any> = new Map();

  public registerToken(payload: any): string {
    const token = generateToken(payload);
    this.activeTokens.set(token, {
      payload,
      createdAt: new Date()
    });
    return token;
  }
}`);

  // Create mock crypto.ts
  fs.writeFileSync(path.join(proj1Dir, 'src', 'utils', 'crypto.ts'), `// Legacy cryptographic token generator
export function generateToken(payload: any): string {
  const salt = "STATIC_SYSTEM_SALT_REPLACE_ME_SECURE";
  return encryptPayload(payload, salt);
}

function encryptPayload(payload: any, salt: string): string {
  // Simulated encryption
  return Buffer.from(JSON.stringify(payload) + salt).toString('base64');
}`);

  // Create mock package.json
  fs.writeFileSync(path.join(proj1Dir, 'package.json'), `{
  "name": "secure-token-vault",
  "version": "1.0.0",
  "scripts": {
    "test:crypto": "node -e \\"console.log('Testing crypto rotation: OK');\\""
  }
}`);

  // Create mock crawler
  fs.writeFileSync(path.join(proj2Dir, 'crawler.js'), `// Data Crawler Worker Code
const http = require('http');

console.log('Data Crawler Initialized');
`);

  // Create some Markdown Wiki pages!
  fs.writeFileSync(path.join(wikiDir, 'Home.md'), `# DocOps Harness Lab Documentation
Welcome to the local development workspace markdown wiki.

## Workspace Structures
This workspace persistent volume is mapped on: \`/workspaces\`.

- **secure-token-vault**: Core cryptographical helpers project.
- **data-crawler-service**: Backend pipeline engine.

## Agent Worksheets
- **Claude Code**: [Claude Runbook](Claude-Runbook.md)
- **Automation Lab**: [Automations Index](Automations-Index.md)
`);

  fs.writeFileSync(path.join(wikiDir, 'Claude-Runbook.md'), `# Claude Code Worker Instructions
This runbook covers instructions for orchestrating refactoring missions.

## Guidelines
1. Always structure modifications as proposed diffs.
2. Trigger test suites before pushing changes.
3. Validate memory leak metrics on multi-agent execution branches.
`);

  fs.writeFileSync(path.join(wikiDir, 'Automations-Index.md'), `# Automation Jobs Index
Illustrative Lab records only; these jobs are not connected to the native DocOps scheduler.

1. **Daily Doc Indexer**: Triggers daily OpenWiki scraper.
2. **Weekly Lint Audit**: Schedules CI tests and logs report summaries.
`);
}

// Low-level DB class
export class WorkstationDatabase {
  private projects: Project[] = [];
  private agents: Agent[] = [];
  private tasks: Task[] = [];
  private mcpServers: MCPServer[] = [];
  private mcpProfiles: MCPProfile[] = [];
  private containerServices: ContainerService[] = [];
  private schedules: ScheduledTask[] = [];
  private auditLogs: AuditLog[] = [];
  private a2aMessages: A2AMessage[] = [];
  private workflows: Workflow[] = [];

  constructor() {
    this.load();
    seedWorkspaceFiles();
  }

  private load() {
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const data = JSON.parse(raw);
        this.projects = data.projects || [];
        this.agents = data.agents || [];
        this.tasks = data.tasks || [];
        this.mcpServers = data.mcpServers || [];
        this.mcpProfiles = data.mcpProfiles || [];
        this.containerServices = data.containerServices || [];
        this.schedules = normalizeSchedules(data.schedules);
        this.auditLogs = data.auditLogs || [];
        this.a2aMessages = data.a2aMessages || [];
        this.workflows = data.workflows || [];
      } catch (e) {
        console.error('Error parsing db file, re-seeding...', e);
        this.seedAndSave();
      }
    } else {
      this.seedAndSave();
    }
  }

  private seedAndSave() {
    this.projects = initialProjects;
    this.agents = initialAgents;
    this.tasks = initialTasks;
    this.mcpServers = initialMCPServers;
    this.mcpProfiles = initialMCPProfiles;
    this.containerServices = initialContainerServices;
    this.schedules = createInitialSchedules();
    this.auditLogs = initialAuditLogs;
    this.a2aMessages = initialA2AMessages;
    this.workflows = initialWorkflows;
    this.save();
  }

  public save() {
    const data = {
      projects: this.projects,
      agents: this.agents,
      tasks: this.tasks,
      mcpServers: this.mcpServers,
      mcpProfiles: this.mcpProfiles,
      containerServices: this.containerServices,
      schedules: this.schedules,
      auditLogs: this.auditLogs,
      a2aMessages: this.a2aMessages,
      workflows: this.workflows
    };
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Failed to write database file', e);
    }
  }

  // Projects Access
  public getProjects() { return this.projects; }
  public addProject(p: Project) { this.projects.push(p); this.save(); }
  public updateProject(id: string, updates: Partial<Project>) {
    const index = this.projects.findIndex(x => x.id === id);
    if (index !== -1) {
      this.projects[index] = { ...this.projects[index], ...updates };
      this.save();
    }
  }
  public deleteProject(id: string) {
    this.projects = this.projects.filter(x => x.id !== id);
    this.save();
  }

  // Agents Access
  public getAgents() { return this.agents; }
  public updateAgent(id: string, updates: Partial<Agent>) {
    const index = this.agents.findIndex(x => x.id === id);
    if (index !== -1) {
      this.agents[index] = { ...this.agents[index], ...updates } as Agent;
      this.save();
    }
  }

  // Tasks Access
  public getTasks() { return this.tasks; }
  public addTask(t: Task) { this.tasks.push(t); this.save(); }
  public updateTask(id: string, updates: Partial<Task>) {
    const index = this.tasks.findIndex(x => x.id === id);
    if (index !== -1) {
      this.tasks[index] = { ...this.tasks[index], ...updates };
      this.save();
    }
  }

  // MCP Access
  public getMCPServers() { return this.mcpServers; }
  public addMCPServer(s: MCPServer) { this.mcpServers.push(s); this.save(); }
  public updateMCPServer(id: string, updates: Partial<MCPServer>) {
    const index = this.mcpServers.findIndex(x => x.id === id);
    if (index !== -1) {
      this.mcpServers[index] = { ...this.mcpServers[index], ...updates } as MCPServer;
      this.save();
    }
  }
  public getMCPProfiles() { return this.mcpProfiles; }
  public addMCPProfile(p: MCPProfile) { this.mcpProfiles.push(p); this.save(); }
  public updateMCPProfile(id: string, updates: Partial<MCPProfile>) {
    const index = this.mcpProfiles.findIndex(x => x.id === id);
    if (index !== -1) {
      this.mcpProfiles[index] = { ...this.mcpProfiles[index], ...updates };
      this.save();
    }
  }

  // Container Services Access
  public getContainerServices() { return this.containerServices; }
  public updateContainerService(id: string, updates: Partial<ContainerService>) {
    const index = this.containerServices.findIndex(x => x.id === id);
    if (index !== -1) {
      this.containerServices[index] = { ...this.containerServices[index], ...updates } as ContainerService;
      this.save();
    }
  }
  public addContainerService(s: ContainerService) {
    this.containerServices.push(s);
    this.save();
  }

  // Schedules Access
  public getSchedules() { return this.schedules; }
  public addSchedule(s: ScheduledTask) { this.schedules.push(s); this.save(); }
  public updateSchedule(id: string, updates: Partial<ScheduledTask>) {
    const index = this.schedules.findIndex(x => x.id === id);
    if (index !== -1) {
      this.schedules[index] = { ...this.schedules[index], ...updates } as ScheduledTask;
      this.save();
    }
  }
  public deleteSchedule(id: string) {
    this.schedules = this.schedules.filter(x => x.id !== id);
    this.save();
  }

  // Audit Logs Access
  public getAuditLogs() { return this.auditLogs; }
  public addAuditLog(l: AuditLog) {
    this.auditLogs.unshift(l); // Most recent first
    if (this.auditLogs.length > 500) this.auditLogs.pop();
    this.save();
  }

  // A2A Messages Access
  public getA2AMessages() { return this.a2aMessages; }
  public addA2AMessage(m: A2AMessage) {
    this.a2aMessages.push(m);
    this.save();
  }

  // Workflows Access
  public getWorkflows() { return this.workflows; }
  public addWorkflow(w: Workflow) {
    this.workflows.push(w);
    this.save();
  }
  public updateWorkflow(id: string, updates: Partial<Workflow>) {
    const index = this.workflows.findIndex(x => x.id === id);
    if (index !== -1) {
      this.workflows[index] = { ...this.workflows[index], ...updates };
      this.save();
    }
  }
  public deleteWorkflow(id: string) {
    this.workflows = this.workflows.filter(x => x.id !== id);
    this.save();
  }

  // Reset entire database
  public resetDB() {
    this.seedAndSave();
  }
}

export const db = new WorkstationDatabase();
