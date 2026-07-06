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

export interface ScheduledTask {
  id: string;
  title: string;
  cronExpression: string; // or "one-shot"
  lastRun?: string;
  nextRun?: string;
  status: 'active' | 'paused' | 'completed';
  agentId: string;
  taskConfig: {
    projectId: string;
    title: string;
    description: string;
    mode: string;
  };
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

export interface AutomationSchedule {
  id: string;
  projectId: string;
  agentId: string;
  name: string;
  cronExpression: string;
  active: boolean;
  nextRunTime: string;
  lastRunTime?: string;
  history?: { id: string; timestamp: string; status: 'success' | 'failed'; logs: string }[];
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

