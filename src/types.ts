export interface Project {
  id: string;
  name: string;
  description: string;
  path: string;
  gitStatus: {
    clean: boolean;
    behind: number;
    ahead: number;
    untracked: string[];
    modified: string[];
    staged: string[];
  };
  branch: string;
  commitHash: string;
  remoteUrl: string;
  lastActivity: string;
}

export interface WorkspaceFile {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  lastModified: string;
  content?: string;
  ownerAgent?: string;
  ownerTask?: string;
}

export type MissionStage = 'todo' | 'active' | 'review' | 'done';

export interface MissionEvidence {
  severity?: string;
  message?: string;
  path?: string;
  line?: number | null;
  kind?: string;
  [key: string]: unknown;
}

export interface Mission {
  id: string;
  title: string;
  stage: MissionStage;
  phase: string;
  type: string;
  mission_class: string;
  owner: string;
  severity: string;
  summary: string;
  source: string;
  paths: string[];
  evidence: MissionEvidence[];
  [key: string]: unknown;
}

export interface CrewMember {
  id: string;
  display_name: string;
  kind: string;
  state: string;
  role: string;
  mission_class: string;
  path: string;
  trigger: string;
  gate: string;
  description: string;
  runtime?: {
    default_mode?: string;
    candidate_runtime?: string;
    schedule_state?: string;
    last_result?: {
      status?: string;
      completed_at?: string;
      summary?: string;
      recommendation?: string;
      path?: string;
    };
  };
  last_result?: {
    status?: string;
    completed_at?: string;
    summary?: string;
    recommendation?: string;
    path?: string;
  };
}

export interface MissionBoard {
  schema_version: number;
  generated_at: string;
  generator: string;
  stages: Array<{ id: MissionStage; label: string }>;
  missions: Mission[];
  crew: CrewMember[];
  helpers: unknown[];
  summary: {
    mission_count: number;
    manual_count: number;
    crew_count: number;
    helper_count: number;
    failure_count: number;
    warning_count: number;
    [key: string]: number;
  };
  manual_source?: {
    path: string;
    mission_count: number;
    review_count: number;
    warnings: MissionEvidence[];
  };
}

export interface HarnessStatus {
  adapter: string;
  project: string;
  connected: boolean;
  readOnly: boolean;
  authority: boolean;
  root: string;
  missionBoard: string;
  missionBoardModifiedAt?: string;
  generatedAt?: string;
  summary?: Record<string, number>;
  capabilities: string[];
  error?: string;
}

export interface HarnessFile {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  lastModified: string;
}

export interface CrewReviewSummary {
  id: string;
  runId: string;
  workerId: string;
  displayName: string;
  role?: string;
  status: string;
  mode: string;
  runtime: string;
  recommendation: string;
  summary: string;
  startedAt?: string;
  completedAt?: string;
  missionId?: string;
  resultPath: string;
  reportPath?: string;
  filesChanged: number;
  validationCount: number;
  candidateCount: number;
  mutationProposal: false;
}

export interface CrewReviewDetail extends CrewReviewSummary {
  evidence: Array<{ kind: string; path: string }>;
  mutations: {
    filesChanged: string[];
    gitWrites: boolean;
    githubWrites: boolean;
  };
  validation: unknown[];
  candidateTruthSurfaces: string[];
  notes: string[];
  request?: {
    path: string;
    requestedBy?: string;
    requestedAt?: string;
    inputs?: unknown;
    constraints?: unknown;
  };
  structuredReport?: unknown;
  reportContent?: string;
}

export interface AgentCard {
  id: string;
  agentId: string;
  trustScore: number;
  rating: string;
  costPerToken: string;
  isA2AEnabled: boolean;
  signature: string;
  publicKey: string;
  capabilities: string[];
}

export interface Agent {
  id: string;
  name: string;
  type: 'claude-code' | 'codex' | 'crush' | 'hermes' | 'openwiki' | 'wiki-worker' | 'custom';
  description: string;
  icon: string;
  status: 'idle' | 'running' | 'offline' | 'needs-auth';
  capabilities: string[];
  agentCard?: AgentCard;
  authStatus: 'authorized' | 'not-configured' | 'blocked' | 'mock-mode';
  permissions: {
    allowShellCommands: boolean;
    allowNetworkAccess: boolean;
    allowFileWrite: boolean;
    mcpProfileId: string;
  };
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  agentId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'paused' | 'awaiting-approval';
  mode: 'read-only' | 'propose-only' | 'write-approved' | 'autonomous-with-bounds';
  mcpProfileId: string;
  createdTime: string;
  updatedTime: string;
  logs: string[];
  proposedDiffs?: {
    file: string;
    original: string;
    modified: string;
    id: string;
    status: 'pending' | 'approved' | 'rejected';
  }[];
  commandApprovals?: {
    id: string;
    command: string;
    status: 'pending' | 'approved' | 'rejected';
  }[];
  result?: string;
}

export interface MCPServer {
  id: string;
  name: string;
  image: string;
  status: 'running' | 'stopped' | 'failed';
  tools: { name: string; description: string; inputSchema: any }[];
  profiles: string[];
  healthcheck: string;
  logs: string[];
  ports: string[];
}

export interface MCPProfile {
  id: string;
  name: string;
  description: string;
  servers: string[]; // Server IDs
  allowedTools: string[]; // Tool names
  callLogs: { timestamp: string; serverId: string; tool: string; args: string; status: 'success' | 'failed'; durationMs: number }[];
}

export interface DocOpsFinding {
  severity: 'fail' | 'warn';
  message: string;
  path?: string;
  line?: number;
}

export interface DocOpsCheck {
  name: string;
  passed: boolean;
  findings: DocOpsFinding[];
}

export interface DocOpsCheckSummary {
  checkCount: number;
  failureCount: number;
  warningCount: number;
}

export interface ScheduleRun {
  id: string;
  trigger: 'manual' | 'scheduled';
  status: 'running' | 'succeeded' | 'failed';
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
  summary?: DocOpsCheckSummary;
  checks?: DocOpsCheck[];
  error?: string;
}

export interface ScheduledTask {
  id: string;
  title: string;
  description: string;
  cronExpression: string;
  timezone: string;
  lastRun?: string;
  nextRun?: string;
  status: 'active' | 'paused';
  job: {
    kind: 'docops-check';
    strict: boolean;
  };
  history: ScheduleRun[];
}

export interface ContainerService {
  id: string;
  name: string;
  description: string;
  image: string;
  status: 'running' | 'stopped' | 'failed' | 'rebuilding';
  ports: string[];
  volumes: string[];
  env: { key: string; value: string; isSecret: boolean }[];
  logs: string[];
  health: string;
  cpu: string;
  memory: string;
  dependencies: string[];
}

export interface AuditLog {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'security';
  category: 'policy' | 'mcp' | 'a2a' | 'task' | 'workspace' | 'auth';
  message: string;
  details?: string;
  agentId?: string;
  taskId?: string;
}

export interface A2AMessage {
  id: string;
  timestamp: string;
  fromAgent: string;
  toAgent: string;
  type: 'request' | 'response' | 'delegate' | 'status_update';
  content: string;
  artifacts?: { name: string; content: string; type: string }[];
}

export interface SystemMetrics {
  cpuUsage: number[];
  memoryUsage: number[];
  diskUsage: number;
  networkIn: number[];
  networkOut: number[];
  queueDepth: number;
  activeAgents: number;
  runningContainers: number;
  serviceHealth: { [key: string]: 'healthy' | 'unhealthy' | 'degraded' };
}

export interface ApprovalRequest {
  id: string;
  taskId: string;
  diffId: string;
  projectId: string;
  title: string;
  createdTime: string;
  proposedCommands: string[];
  diffBlock: {
    filePath: string;
    originalBlock: string;
    modifiedBlock: string;
  };
}

export interface WorkflowStep {
  id: string;
  name: string;
  type: 'sequential' | 'parallel' | 'conditional' | 'handoff';
  agentId: string;
  mcpProfileId?: string;
  description: string;
  condition?: {
    field: string;
    operator: 'equals' | 'contains';
    value: string;
    trueNextStepId?: string;
    falseNextStepId?: string;
  };
  nextStepIds?: string[];
  position?: { x: number; y: number };
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  version: number;
  projectId: string;
  steps: WorkflowStep[];
  startStepId: string;
  createdTime: string;
  updatedTime: string;
}

