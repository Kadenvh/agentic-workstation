import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';

dotenv.config();

import { db } from './server/db';
import { runAgentTask, applyFileDiff, executeApprovedCommand } from './server/agents';
import { harness } from './server/harness';
import { PathAccessError, resolveExistingPathWithinRoot, resolveWritablePathWithinRoot } from './server/paths';
import {
  ScheduleBusyError,
  ScheduleNotFoundError,
  setScheduleStatus,
  startScheduler,
  triggerScheduleNow
} from './server/scheduler';
import { MCPServer, Task, Project, ContainerService, AuditLog, Workflow, ApprovalRequest } from './src/types';

const app = express();
const configuredPort = Number(process.env.PORT ?? 3000);
const PORT = Number.isInteger(configuredPort) && configuredPort >= 1 && configuredPort <= 65535
  ? configuredPort
  : 3000;

app.use(express.json());

// Initialize Background Automation Engine
startScheduler();

const WORKSPACES_ROOT = path.join(process.cwd(), 'workspaces');

function sendAccessError(res: express.Response, error: unknown): void {
  if (error instanceof PathAccessError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  console.error('Harness access error:', error);
  res.status(500).json({ error: 'Unable to access the requested resource' });
}

function workspaceRoot(projPath: string): string {
  if (!/^[A-Za-z0-9._-]+$/.test(projPath) || projPath === '.' || projPath === '..') {
    throw new PathAccessError('Invalid workspace identifier', 403);
  }
  return resolveExistingPathWithinRoot(WORKSPACES_ROOT, projPath);
}

// ==========================================
// 0. External Harness Adapter (Read-Only)
// ==========================================
app.get('/api/harness', (req, res) => {
  const status = harness.getStatus();
  res.status(status.connected ? 200 : 503).json(status);
});

app.get('/api/harness/missions', (req, res) => {
  try {
    res.json(harness.readMissionBoard());
  } catch (error) {
    sendAccessError(res, error);
  }
});

app.get('/api/harness/reviews', (req, res) => {
  try {
    res.json(harness.listCrewReviews());
  } catch (error) {
    sendAccessError(res, error);
  }
});

app.get('/api/harness/reviews/:workerId/:runId', (req, res) => {
  try {
    res.json(harness.readCrewReview(req.params.workerId, req.params.runId));
  } catch (error) {
    sendAccessError(res, error);
  }
});

app.get('/api/harness/files', (req, res) => {
  try {
    const requestedPath = typeof req.query.path === 'string' ? req.query.path : '';
    res.json(harness.listFiles(requestedPath));
  } catch (error) {
    sendAccessError(res, error);
  }
});

app.get('/api/harness/file', (req, res) => {
  try {
    if (typeof req.query.path !== 'string' || !req.query.path) {
      return res.status(400).json({ error: 'Missing path query' });
    }
    res.json(harness.readFile(req.query.path));
  } catch (error) {
    sendAccessError(res, error);
  }
});

// ==========================================
// 1. Projects & Workspaces Endpoints
// ==========================================
app.get('/api/projects', (req, res) => {
  res.json(db.getProjects());
});

app.post('/api/projects', (req, res) => {
  const { name, description, remoteUrl } = req.body;
  const id = `proj-${Date.now()}`;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  
  // Create project metadata
  const newProject: Project = {
    id,
    name,
    description,
    path: slug,
    gitStatus: {
      clean: true,
      behind: 0,
      ahead: 0,
      untracked: [],
      modified: [],
      staged: []
    },
    branch: 'main',
    commitHash: '000000000000000000000000',
    remoteUrl: remoteUrl || `git@github.com:agent-workstation/${slug}.git`,
    lastActivity: new Date().toISOString()
  };

  db.addProject(newProject);

  // Physically instantiate workspace directory
  const projDir = path.join(process.cwd(), 'workspaces', slug);
  if (!fs.existsSync(projDir)) {
    fs.mkdirSync(projDir, { recursive: true });
    // Write sample files
    fs.writeFileSync(path.join(projDir, 'README.md'), `# ${name}\n\n${description}\n\nGenerated inside the DocOps Harness Lab.`);
    fs.mkdirSync(path.join(projDir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(projDir, 'src', 'index.ts'), `// Entry point for ${name}\nconsole.log("Initialized!");\n`);
  }

  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'workspace',
    message: `Created new project workspace: "${name}"`
  });

  res.status(201).json(newProject);
});

app.post('/api/projects/:id/reset', (req, res) => {
  const { id } = req.params;
  const proj = db.getProjects().find(p => p.id === id);
  if (!proj) return res.status(404).json({ error: 'Project not found' });

  // Reset actual folder
  const projDir = path.join(process.cwd(), 'workspaces', proj.path);
  if (fs.existsSync(projDir)) {
    try {
      fs.rmSync(projDir, { recursive: true, force: true });
    } catch (e) {}
  }
  fs.mkdirSync(projDir, { recursive: true });
  fs.writeFileSync(path.join(projDir, 'README.md'), `# ${proj.name}\n\n${proj.description}\n\nReset/rolled back to initial snapshot.`);
  fs.mkdirSync(path.join(projDir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(projDir, 'src', 'index.ts'), `// Re-initialized entry point\n`);

  db.updateProject(id, {
    gitStatus: { clean: true, behind: 0, ahead: 0, untracked: [], modified: [], staged: [] }
  });

  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'warn',
    category: 'workspace',
    message: `Workspace reset: Rolled back folder to snapshot: "/workspaces/${proj.path}"`
  });

  res.json({ success: true, message: 'Workspace fully reset to clean slate' });
});

app.delete('/api/projects/:id', (req, res) => {
  const { id } = req.params;
  const proj = db.getProjects().find(p => p.id === id);
  if (proj) {
    db.deleteProject(id);
    const projDir = path.join(process.cwd(), 'workspaces', proj.path);
    if (fs.existsSync(projDir)) {
      try {
        fs.rmSync(projDir, { recursive: true, force: true });
      } catch (e) {}
    }
    db.addAuditLog({
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      level: 'warn',
      category: 'workspace',
      message: `Deleted project workspace and purged folder from disk: "${proj.name}"`
    });
  }
  res.json({ success: true });
});

// File Browser API
app.get('/api/workspaces/:projPath/files', (req, res) => {
  const { projPath } = req.params;
  try {
    const projDir = workspaceRoot(projPath);
    const files: any[] = [];
    function scan(dir: string) {
      const list = fs.readdirSync(dir);
      list.forEach(file => {
        const fullPath = path.join(dir, file);
        const stat = fs.lstatSync(fullPath);
        if (stat.isSymbolicLink()) return;
        const isDir = stat.isDirectory();

        if (file !== 'node_modules' && file !== '.git' && file !== 'dist') {
          files.push({
            name: file,
            path: path.relative(projDir, fullPath).replace(/\\/g, '/'),
            isDirectory: isDir,
            size: stat.size,
            lastModified: stat.mtime.toISOString()
          });
          if (isDir) {
            scan(fullPath);
          }
        }
      });
    }
    scan(projDir);
    res.json(files);
  } catch (error) {
    sendAccessError(res, error);
  }
});

// Get file contents
app.get('/api/workspaces/:projPath/file', (req, res) => {
  const { projPath } = req.params;
  const { filePath } = req.query;
  if (typeof filePath !== 'string' || !filePath) return res.status(400).json({ error: 'Missing filePath query' });

  try {
    const fullPath = resolveExistingPathWithinRoot(workspaceRoot(projPath), filePath);
    if (!fs.statSync(fullPath).isFile()) {
      return res.status(400).json({ error: 'Requested path is not a file' });
    }
    const content = fs.readFileSync(fullPath, 'utf-8');
    res.json({ content });
  } catch (error) {
    sendAccessError(res, error);
  }
});

// Write / Edit file directly
app.post('/api/workspaces/:projPath/file', (req, res) => {
  const { projPath } = req.params;
  const { filePath, content } = req.body;
  if (typeof filePath !== 'string' || typeof content !== 'string') return res.status(400).json({ error: 'Missing parameters' });

  try {
    const root = workspaceRoot(projPath);
    const fullPath = resolveWritablePathWithinRoot(root, filePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf-8');
    db.addAuditLog({
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      level: 'info',
      category: 'workspace',
      message: `Directly edited workspace file: /workspaces/${projPath}/${filePath}`
    });
    res.json({ success: true });
  } catch (error) {
    sendAccessError(res, error);
  }
});

// Search files (grep-like)
app.post('/api/workspaces/:projPath/search', (req, res) => {
  const { projPath } = req.params;
  const { query } = req.body;
  if (typeof query !== 'string' || !query.trim()) return res.json([]);

  try {
    const projDir = workspaceRoot(projPath);
    const matches: any[] = [];
    function searchDir(dir: string) {
      const list = fs.readdirSync(dir);
      list.forEach(file => {
        const fullPath = path.join(dir, file);
        const stat = fs.lstatSync(fullPath);
        if (stat.isSymbolicLink()) return;
        if (stat.isDirectory()) {
          if (file !== 'node_modules' && file !== '.git') searchDir(fullPath);
        } else {
          try {
            const content = fs.readFileSync(fullPath, 'utf-8');
            if (content.toLowerCase().includes(query.toLowerCase()) || file.toLowerCase().includes(query.toLowerCase())) {
              matches.push({
                file: path.relative(projDir, fullPath).replace(/\\/g, '/'),
                line: content.split('\n').findIndex(l => l.toLowerCase().includes(query.toLowerCase())) + 1,
                snippet: content.split('\n').find(l => l.toLowerCase().includes(query.toLowerCase()))?.trim() || file
              });
            }
          } catch {}
        }
      });
    }
    searchDir(projDir);
    res.json(matches);
  } catch (error) {
    sendAccessError(res, error);
  }
});

// ==========================================
// 2. Agents Console Endpoints
// ==========================================
app.get('/api/agents', (req, res) => {
  res.json(db.getAgents());
});

app.patch('/api/agents/:id', (req, res) => {
  const { id } = req.params;
  const { authStatus, permissions } = req.body;
  db.updateAgent(id, { authStatus, permissions });
  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'security',
    category: 'policy',
    message: `Updated agent configurations & access boundaries: ${id}`
  });
  res.json({ success: true });
});

// ==========================================
// 3. Task Cockpit & Approval Endpoints
// ==========================================
app.get('/api/tasks', (req, res) => {
  res.json(db.getTasks());
});

app.get('/api/approvals', (req, res) => {
  const approvals: ApprovalRequest[] = [];
  for (const task of db.getTasks()) {
    const commands = (task.commandApprovals || [])
      .filter(command => command.status === 'pending')
      .map(command => command.command);
    for (const diff of task.proposedDiffs || []) {
      if (diff.status !== 'pending') continue;
      approvals.push({
        id: task.id + ':' + diff.id,
        taskId: task.id,
        diffId: diff.id,
        projectId: task.projectId,
        title: task.title,
        createdTime: task.createdTime,
        proposedCommands: commands,
        diffBlock: {
          filePath: diff.file,
          originalBlock: diff.original,
          modifiedBlock: diff.modified
        }
      });
    }
  }
  res.json(approvals);
});

app.post('/api/approvals/:taskId/approve', (req, res) => {
  const { taskId } = req.params;
  const task = db.getTasks().find(item => item.id === taskId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const requestedDiffId = typeof req.body?.diffId === 'string' ? req.body.diffId : undefined;
  const diff = requestedDiffId
    ? task.proposedDiffs?.find(item => item.id === requestedDiffId)
    : task.proposedDiffs?.find(item => item.status === 'pending');
  if (!diff || diff.status !== 'pending') {
    return res.status(400).json({ error: 'Pending diff not found' });
  }

  if (!applyFileDiff(taskId, diff.id)) {
    return res.status(400).json({ error: 'Diff could not be applied' });
  }

  const allowedCommands = Array.isArray(req.body?.allowedCommands)
    ? req.body.allowedCommands.filter((command: unknown): command is string => typeof command === 'string')
    : [];
  const commandResults = (task.commandApprovals || [])
    .filter(command => command.status === 'pending' && allowedCommands.includes(command.command))
    .map(command => ({ command: command.command, ...executeApprovedCommand(taskId, command.id) }));

  const refreshed = db.getTasks().find(item => item.id === taskId);
  const stillPending = Boolean(
    refreshed?.proposedDiffs?.some(item => item.status === 'pending') ||
    refreshed?.commandApprovals?.some(item => item.status === 'pending')
  );
  db.updateTask(taskId, {
    status: stillPending ? 'awaiting-approval' : 'completed',
    updatedTime: new Date().toISOString()
  });

  res.json({ success: true, diffId: diff.id, commandResults, stillPending });
});

app.post('/api/approvals/:taskId/reject', (req, res) => {
  const { taskId } = req.params;
  const task = db.getTasks().find(item => item.id === taskId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const requestedDiffId = typeof req.body?.diffId === 'string' ? req.body.diffId : undefined;
  const diff = requestedDiffId
    ? task.proposedDiffs?.find(item => item.id === requestedDiffId)
    : task.proposedDiffs?.find(item => item.status === 'pending');
  if (!diff || diff.status !== 'pending') {
    return res.status(400).json({ error: 'Pending diff not found' });
  }

  diff.status = 'rejected';
  const feedback = typeof req.body?.feedback === 'string' ? req.body.feedback.trim() : '';
  const stillPending = Boolean(task.proposedDiffs?.some(item => item.status === 'pending'));
  db.updateTask(taskId, {
    proposedDiffs: [...(task.proposedDiffs || [])],
    status: stillPending ? 'awaiting-approval' : 'paused',
    logs: [...task.logs, '[Review] Diff rejected' + (feedback ? ': ' + feedback : '.')],
    updatedTime: new Date().toISOString()
  });
  db.addAuditLog({
    id: 'audit-' + Date.now() + '-reject',
    timestamp: new Date().toISOString(),
    level: 'warn',
    category: 'policy',
    message: 'Rejected proposed file change to: "' + diff.file + '"',
    taskId,
    agentId: task.agentId
  });
  res.json({ success: true, diffId: diff.id, stillPending });
});

app.post('/api/tasks', (req, res) => {
  const { projectId, title, description, agentId, mode, mcpProfileId } = req.body;
  const id = `task-${Date.now()}`;
  
  const newTask: Task = {
    id,
    projectId,
    title,
    description,
    agentId,
    status: 'pending',
    mode: mode || 'propose-only',
    mcpProfileId: mcpProfileId || 'profile-standard',
    createdTime: new Date().toISOString(),
    updatedTime: new Date().toISOString(),
    logs: [`[Workstation] Task initialized. Waiting for agent dispatch...`]
  };

  db.addTask(newTask);
  res.status(201).json(newTask);
});

// ==========================================
// 3b. Workflows & Visual Composer Endpoints
// ==========================================
app.get('/api/workflows', (req, res) => {
  res.json(db.getWorkflows());
});

app.post('/api/workflows', (req, res) => {
  const { name, description, projectId, steps, startStepId, version } = req.body;
  const id = `wf-${Date.now()}`;
  const newWorkflow: Workflow = {
    id,
    name,
    description,
    projectId: projectId || 'proj-1',
    steps: steps || [],
    startStepId: startStepId || (steps && steps[0]?.id) || '',
    version: version || 1,
    createdTime: new Date().toISOString(),
    updatedTime: new Date().toISOString()
  };
  db.addWorkflow(newWorkflow);
  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'workspace',
    message: `Created reusable visual workflow template: "${name}"`
  });
  res.status(201).json(newWorkflow);
});

app.put('/api/workflows/:id', (req, res) => {
  const { id } = req.params;
  const { name, description, steps, startStepId, version } = req.body;
  const workflow = db.getWorkflows().find(w => w.id === id);
  if (!workflow) return res.status(404).json({ error: 'Workflow not found' });

  db.updateWorkflow(id, {
    name: name || workflow.name,
    description: description || workflow.description,
    steps: steps || workflow.steps,
    startStepId: startStepId || workflow.startStepId,
    version: version ? version : workflow.version + 1,
    updatedTime: new Date().toISOString()
  });

  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'workspace',
    message: `Updated visual workflow template: "${name || workflow.name}" (v${version || workflow.version + 1})`
  });

  res.json(db.getWorkflows().find(w => w.id === id));
});

app.delete('/api/workflows/:id', (req, res) => {
  const { id } = req.params;
  const workflow = db.getWorkflows().find(w => w.id === id);
  if (workflow) {
    db.deleteWorkflow(id);
    db.addAuditLog({
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      level: 'warn',
      category: 'workspace',
      message: `Deleted visual workflow template: "${workflow.name}"`
    });
  }
  res.json({ success: true });
});

app.post('/api/workflows/:id/trigger', (req, res) => {
  const { id } = req.params;
  const workflow = db.getWorkflows().find(w => w.id === id);
  if (!workflow) return res.status(404).json({ error: 'Workflow not found' });

  const taskId = `task-wf-${Date.now()}`;
  
  // Format initial logs based on the steps defined in the workflow!
  const firstStep = workflow.steps.find(s => s.id === workflow.startStepId) || workflow.steps[0];
  const logs = [
    `[Workflow Orchestrator] Initializing multi-agent workflow: "${workflow.name}" (v${workflow.version})`,
    `[Workflow Orchestrator] Total steps: ${workflow.steps.length}`,
    `[Workflow Orchestrator] Deploying step 1: "${firstStep?.name || 'Start'}" executing via ${firstStep?.agentId || 'agent-claude'}`
  ];

  if (firstStep) {
    logs.push(`[${firstStep.agentId}] Loaded capability profile. Operating mode set to autonomous.`);
    if (firstStep.mcpProfileId) {
      logs.push(`[${firstStep.agentId}] Associated MCP tools: read_file, write_file, search_grep via profile: "${firstStep.mcpProfileId}"`);
    }
  }

  const newTask: Task = {
    id: taskId,
    projectId: workflow.projectId,
    title: `[WF] ${workflow.name}`,
    description: `Multi-agent visual workflow execution. Steps:\n` + workflow.steps.map((s, idx) => `${idx + 1}. [${s.type.toUpperCase()}] ${s.name} (${s.agentId})`).join('\n'),
    agentId: firstStep?.agentId || 'agent-claude',
    status: 'running',
    mode: 'autonomous-with-bounds',
    mcpProfileId: firstStep?.mcpProfileId || 'profile-standard',
    createdTime: new Date().toISOString(),
    updatedTime: new Date().toISOString(),
    logs
  };

  db.addTask(newTask);

  let currentStepIndex = 0;
  
  function executeNextMockStep() {
    setTimeout(() => {
      const activeTask = db.getTasks().find(t => t.id === taskId);
      if (!activeTask || activeTask.status !== 'running') return;

      currentStepIndex++;
      if (currentStepIndex >= workflow.steps.length) {
        db.updateTask(taskId, {
          status: 'completed',
          updatedTime: new Date().toISOString(),
          logs: [
            ...activeTask.logs,
            `[Workflow Orchestrator] Sequential pipeline finished successfully. All execution bounds validated.`,
            `[System] Container state: clean. Mapped volumes committed.`
          ]
        });
        db.addAuditLog({
          id: `audit-${Date.now()}`,
          timestamp: new Date().toISOString(),
          level: 'info',
          category: 'task',
          message: `Multi-agent workflow completed: "${workflow.name}"`
        });
        return;
      }

      const step = workflow.steps[currentStepIndex];
      const newLogs = [...activeTask.logs];

      newLogs.push(`[Workflow Orchestrator] Progressing to step ${currentStepIndex + 1}: "${step.name}" (${step.type.toUpperCase()})`);

      if (step.type === 'handoff') {
        const prevStep = workflow.steps[currentStepIndex - 1];
        newLogs.push(`[A2A Router] Initiating handoff signature verification: ${prevStep?.agentId || 'agent-codex'} -> ${step.agentId}`);
        newLogs.push(`[A2A Router] Exchanging keys. Signature: "sig_handshake_${Math.floor(Math.random() * 1000000).toString(16)}"`);
        newLogs.push(`[${step.agentId}] Handshake accepted. Allocating local work subdirectory.`);
      } else if (step.type === 'conditional') {
        newLogs.push(`[${step.agentId}] Evaluating branch condition: "${step.condition?.field || 'exit_code'}" ${step.condition?.operator || 'equals'} "${step.condition?.value || '0'}"`);
        newLogs.push(`[${step.agentId}] Evaluation returned TRUE. Branching to path step ID: "${step.condition?.trueNextStepId || 'step-4a'}"`);
      } else if (step.type === 'parallel') {
        newLogs.push(`[Workflow Orchestrator] Splitting execution into parallel threads.`);
        newLogs.push(`[Thread-A] Spawning container executor for step: "${step.name}"`);
      }

      newLogs.push(`[${step.agentId}] Operating task: "${step.description}"`);
      if (step.mcpProfileId) {
        newLogs.push(`[${step.agentId}] Contextualized profile loaded: ${step.mcpProfileId}`);
      }

      db.updateTask(taskId, {
        logs: newLogs,
        agentId: step.agentId,
        mcpProfileId: step.mcpProfileId || activeTask.mcpProfileId,
        updatedTime: new Date().toISOString()
      });

      executeNextMockStep();
    }, 4000);
  }

  executeNextMockStep();

  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'task',
    message: `Triggered multi-agent workflow: "${workflow.name}"`
  });

  res.status(201).json(newTask);
});

// Dispatch Task
app.post('/api/tasks/:id/run', async (req, res) => {
  const { id } = req.params;
  const task = db.getTasks().find(t => t.id === id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  // Async invoke agent run so client doesn't timeout!
  runAgentTask(id).catch(err => {
    console.error('Agent dispatch crash:', err);
  });

  res.json({ success: true, message: 'Agent container running task.' });
});

// Approve File Diff
app.post('/api/tasks/:id/diffs/:diffId/approve', (req, res) => {
  const { id, diffId } = req.params;
  const success = applyFileDiff(id, diffId);
  if (success) {
    res.json({ success: true, message: 'Diff applied to file successfully' });
  } else {
    res.status(400).json({ error: 'Could not apply diff or already approved' });
  }
});

// Reject File Diff
app.post('/api/tasks/:id/diffs/:diffId/reject', (req, res) => {
  const { id, diffId } = req.params;
  const task = db.getTasks().find(t => t.id === id);
  if (task && task.proposedDiffs) {
    const diff = task.proposedDiffs.find(d => d.id === diffId);
    if (diff) {
      diff.status = 'rejected';
      db.updateTask(id, { proposedDiffs: [...task.proposedDiffs] });
      db.addAuditLog({
        id: `audit-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: 'warn',
        category: 'policy',
        message: `Rejected proposed file change to: "${diff.file}"`
      });
    }
  }
  res.json({ success: true });
});

// Approve Command Run
app.post('/api/tasks/:id/commands/:cmdId/approve', (req, res) => {
  const { id, cmdId } = req.params;
  const result = executeApprovedCommand(id, cmdId);
  if (result.success) {
    res.json({ success: true, output: result.output });
  } else {
    res.status(400).json({ error: result.output });
  }
});

// Reject Command Run
app.post('/api/tasks/:id/commands/:cmdId/reject', (req, res) => {
  const { id, cmdId } = req.params;
  const task = db.getTasks().find(t => t.id === id);
  if (task && task.commandApprovals) {
    const cmd = task.commandApprovals.find(c => c.id === cmdId);
    if (cmd) {
      cmd.status = 'rejected';
      db.updateTask(id, { commandApprovals: [...task.commandApprovals] });
      db.addAuditLog({
        id: `audit-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: 'warn',
        category: 'policy',
        message: `Rejected shell command execution gate: "${cmd.command}"`
      });
    }
  }
  res.json({ success: true });
});

// ==========================================
// 4. Model Context Protocol (MCP) Endpoints
// ==========================================
app.get('/api/mcp/servers', (req, res) => {
  res.json(db.getMCPServers());
});

app.post('/api/mcp/servers', (req, res) => {
  const { name, image, tools, ports } = req.body;
  const id = `mcp-${Date.now()}`;
  const newServer: MCPServer = {
    id,
    name,
    image,
    status: 'running',
    tools: tools || [],
    profiles: ['profile-standard'],
    healthcheck: 'healthy (up < 1 min)',
    logs: [`[MCP Gateway] Containerized server ${name} initialized successfully.`],
    ports: ports || []
  };
  db.addMCPServer(newServer);
  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'mcp',
    message: `Registered containerized MCP server: "${name}"`
  });
  res.status(201).json(newServer);
});

app.post('/api/mcp/servers/:id/toggle', (req, res) => {
  const { id } = req.params;
  const server = db.getMCPServers().find(s => s.id === id);
  if (server) {
    const nextStatus = server.status === 'running' ? 'stopped' : 'running';
    db.updateMCPServer(id, {
      status: nextStatus,
      healthcheck: nextStatus === 'running' ? 'healthy (restarted)' : 'offline'
    });
    db.addAuditLog({
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      level: 'info',
      category: 'mcp',
      message: `Toggled MCP Server container lifecycle: ${server.name} -> ${nextStatus.toUpperCase()}`
    });
  }
  res.json({ success: true });
});

app.get('/api/mcp/profiles', (req, res) => {
  res.json(db.getMCPProfiles());
});

app.post('/api/mcp/profiles', (req, res) => {
  const { name, description, servers, allowedTools } = req.body;
  const id = `profile-${Date.now()}`;
  const newProfile = { id, name, description, servers, allowedTools, callLogs: [] };
  db.addMCPProfile(newProfile);
  res.status(201).json(newProfile);
});

// Trigger a mock tool call test!
app.post('/api/mcp/test', (req, res) => {
  const { serverId, toolName, args } = req.body;
  const start = Date.now();
  
  // Simulate tools
  let responseText = `Executed ${toolName} successfully!`;
  if (toolName === 'read_file') {
    responseText = `[File Contents from /workspaces/README.md]\n# Secure Token Vault\nA containerized cryptographic token rotates Epoch Salts per rotation limits...`;
  } else if (toolName === 'http_get') {
    responseText = `{"status": 200, "data": {"repository": "node", "forks": 25114, "stars": 105432}}`;
  }

  const profile = db.getMCPProfiles()[0];
  if (profile) {
    profile.callLogs.unshift({
      timestamp: new Date().toISOString(),
      serverId,
      tool: toolName,
      args: JSON.stringify(args),
      status: 'success',
      durationMs: Date.now() - start + 15
    });
    db.save();
  }

  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'mcp',
    message: `Test MCP Tool Triggered: "${toolName}" on server "${serverId}"`
  });

  res.json({ result: responseText });
});

// ==========================================
// 5. Agent to Agent (A2A) Endpoints
// ==========================================
app.get('/api/a2a/messages', (req, res) => {
  res.json(db.getA2AMessages());
});

app.post('/api/a2a/messages', (req, res) => {
  const { fromAgent, toAgent, type, content } = req.body;
  const msg = {
    id: `a2a-${Date.now()}`,
    timestamp: new Date().toISOString(),
    fromAgent,
    toAgent,
    type,
    content
  };
  db.addA2AMessage(msg);

  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'a2a',
    message: `A2A Communication triggered: ${fromAgent} -> ${toAgent} (${type.toUpperCase()})`
  });

  res.status(201).json(msg);
});

// ==========================================
// 6. Automation Scheduler Endpoints
// ==========================================
app.get('/api/schedules', (req, res) => {
  res.json(db.getSchedules());
});

app.post('/api/schedules/:id/toggle', (req, res) => {
  const { id } = req.params;
  const sched = db.getSchedules().find(s => s.id === id);
  if (!sched) {
    res.status(404).json({ error: `Schedule not found: ${id}` });
    return;
  }

  const nextStatus = sched.status === 'active' ? 'paused' : 'active';
  const updated = setScheduleStatus(id, nextStatus);
  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'policy',
    message: `DocOps schedule "${sched.title}" is now ${nextStatus}`
  });
  res.json(updated);
});

app.post('/api/schedules/:id/trigger', async (req, res) => {
  const { id } = req.params;
  try {
    const run = await triggerScheduleNow(id, 'manual');
    res.json(run);
  } catch (error) {
    if (error instanceof ScheduleNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof ScheduleBusyError) {
      res.status(409).json({ error: error.message });
      return;
    }
    console.error('[DocOps Scheduler] Manual trigger failed:', error);
    res.status(502).json({ error: error instanceof Error ? error.message : 'DocOps check failed' });
  }
});

// ==========================================
// 7. Service Catalog Endpoints
// ==========================================
app.get('/api/services', (req, res) => {
  res.json(db.getContainerServices());
});

app.post('/api/services/:id/toggle', (req, res) => {
  const { id } = req.params;
  const service = db.getContainerServices().find(s => s.id === id);
  if (service) {
    const nextStatus = service.status === 'running' ? 'stopped' : 'running';
    db.updateContainerService(id, {
      status: nextStatus,
      health: nextStatus === 'running' ? 'healthy' : 'stopped'
    });
    db.addAuditLog({
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      level: 'warn',
      category: 'policy',
      message: `Container service lifecycle modified: ${service.name} -> ${nextStatus.toUpperCase()}`
    });
  }
  res.json({ success: true });
});

app.post('/api/services/:id/rebuild', (req, res) => {
  const { id } = req.params;
  const service = db.getContainerServices().find(s => s.id === id);
  if (service) {
    db.updateContainerService(id, { status: 'rebuilding', health: 'degraded' });
    setTimeout(() => {
      db.updateContainerService(id, { status: 'running', health: 'healthy' });
      db.addAuditLog({
        id: `audit-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: 'info',
        category: 'workspace',
        message: `Service container built successfully: "${service.name}"`
      });
    }, 4000);
  }
  res.json({ success: true });
});

app.post('/api/services', (req, res) => {
  const { name, description, image, ports, env } = req.body;
  const id = `svc-custom-${Date.now()}`;
  const newSvc: ContainerService = {
    id,
    name,
    description,
    image,
    status: 'running',
    ports: ports || [],
    volumes: [`${name}-vol`],
    env: (env || []).map((e: any) => ({ key: e.key, value: e.value, isSecret: !!e.isSecret })),
    logs: [`[System Catalog] Starting container: ${name}`, `[System Catalog] Mapped volumes. Service healthy.`],
    health: 'healthy',
    cpu: '0.0%',
    memory: '15 MB',
    dependencies: []
  };
  db.addContainerService(newSvc);
  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'workspace',
    message: `Created and deployed custom catalog containerized service: "${name}"`
  });
  res.status(201).json(newSvc);
});

// ==========================================
// 8. Audit & Security Policy Endpoints
// ==========================================
app.get('/api/audit', (req, res) => {
  res.json(db.getAuditLogs());
});

app.post('/api/audit/clear', (req, res) => {
  db.resetDB();
  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'warn',
    category: 'auth',
    message: 'System configuration reset and initialized to clean slate parameters'
  });
  res.json({ success: true });
});

// ==========================================
// 9. Observability Streams (System Metrics Generator)
// ==========================================
let metricSeconds = 0;
let chaosActive = false;

// Toggles container chaos mode
app.post('/api/observability/chaos', (req, res) => {
  chaosActive = !chaosActive;
  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: chaosActive ? 'error' : 'info',
    category: 'policy',
    message: chaosActive 
      ? '🚨 [Chaos Engineering] Injecting artificial container stress. CPU and latency spikes activated!' 
      : '✅ [Chaos Engineering] Stress testing deactivated. Re-stabilizing worker nodes.'
  });
  res.json({ chaosActive });
});

// Advanced Performance and Heatmap endpoint
app.get('/api/observability/perf', (req, res) => {
  const currentTick = metricSeconds;
  
  // Base values adjusted by chaos
  const multiplier = chaosActive ? 3.5 : 1.0;
  const failureChance = chaosActive ? 0.35 : 0.04;
  
  // Generate historical data (last 12 ticks)
  const historyTicks = Array.from({ length: 12 }, (_, index) => {
    const tick = currentTick - (11 - index);
    const timeLabel = new Date(Date.now() - (11 - index) * 5000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    // Core workers latency
    const claudeLatency = Math.round((4200 + 800 * Math.sin(tick * 0.4) + (chaosActive ? 5000 : 0)) * multiplier);
    const codexLatency = Math.round((2800 + 400 * Math.cos(tick * 0.3) + (chaosActive ? 4000 : 0)) * multiplier);
    const a2aLatency = Math.round((45 + 15 * Math.sin(tick * 0.5) + (chaosActive ? 400 : 0)) * multiplier);
    const mcpLatency = Math.round((310 + 60 * Math.cos(tick * 0.2) + (chaosActive ? 1200 : 0)) * multiplier);
    
    // Success rate
    const successRate = Math.max(50, Math.round((96 - (Math.sin(tick * 0.2) * 2) - (chaosActive ? 30 : 0))));
    const completed = Math.round(15 + 5 * Math.sin(tick * 0.3));
    const failed = chaosActive ? Math.round(5 + 3 * Math.cos(tick * 0.4)) : (Math.random() > 0.85 ? 1 : 0);

    return {
      tick,
      time: timeLabel,
      claudeLatency,
      codexLatency,
      a2aLatency,
      mcpLatency,
      successRate,
      completed,
      failed,
      cpuClaude: Math.min(100, Math.round((18 + 5 * Math.sin(tick * 0.5) + (chaosActive ? 65 : 0)))),
      cpuCodex: Math.min(100, Math.round((14 + 4 * Math.cos(tick * 0.4) + (chaosActive ? 55 : 0)))),
      cpuA2a: Math.min(100, Math.round((3 + 1 * Math.sin(tick * 0.6) + (chaosActive ? 25 : 0)))),
      cpuMcp: Math.min(100, Math.round((8 + 2 * Math.cos(tick * 0.3) + (chaosActive ? 45 : 0)))),
      ramClaude: Math.min(512, Math.round(240 + 12 * Math.cos(tick * 0.1) + (chaosActive ? 180 : 0))),
      ramCodex: Math.min(512, Math.round(180 + 8 * Math.sin(tick * 0.15) + (chaosActive ? 150 : 0))),
      ramA2a: Math.min(128, Math.round(22 + 2 * Math.cos(tick * 0.2) + (chaosActive ? 45 : 0))),
      ramMcp: Math.min(256, Math.round(45 + 5 * Math.sin(tick * 0.1) + (chaosActive ? 90 : 0)))
    };
  });

  // Microservices detailed status
  const microservices = [
    { id: 'gui-web', name: 'GUI Web Client', status: chaosActive ? 'degraded' : 'healthy', uptime: '99.98%', latency: chaosActive ? '112ms' : '14ms', cpu: chaosActive ? '22%' : '1.2%', memory: '48 MB', version: 'v1.0.4' },
    { id: 'runtime-api', name: 'Runtime API Gateway', status: chaosActive ? 'degraded' : 'healthy', uptime: '100.00%', latency: chaosActive ? '94ms' : '8ms', cpu: chaosActive ? '18%' : '0.8%', memory: '32 MB', version: 'v1.2.1' },
    { id: 'postgres-db', name: 'Postgres DB Node', status: 'healthy', uptime: '100.00%', latency: chaosActive ? '32ms' : '3ms', cpu: chaosActive ? '35%' : '2.1%', memory: '128 MB', version: 'v15.4' },
    { id: 'nats-bus', name: 'NATS Event Bus', status: 'healthy', uptime: '100.00%', latency: chaosActive ? '12ms' : '1ms', cpu: chaosActive ? '8%' : '0.4%', memory: '16 MB', version: 'v2.10' },
    { id: 'claude-worker', name: 'Claude Code Executor', status: chaosActive ? 'degraded' : 'healthy', uptime: '99.85%', latency: chaosActive ? '12.8s' : '4.2s', cpu: chaosActive ? '92%' : '15.4%', memory: chaosActive ? '440 MB' : '256 MB', version: 'v2.0' },
    { id: 'codex-worker', name: 'Codex Dev Worker', status: chaosActive ? 'unhealthy' : 'healthy', uptime: '99.91%', latency: chaosActive ? '10.5s' : '2.8s', cpu: chaosActive ? '85%' : '12.1%', memory: chaosActive ? '390 MB' : '192 MB', version: 'v1.8' },
    { id: 'a2a-router', name: 'A2A Router Bus', status: 'healthy', uptime: '100.00%', latency: chaosActive ? '140ms' : '45ms', cpu: chaosActive ? '12%' : '0.5%', memory: '24 MB', version: 'v1.1' },
    { id: 'mcp-gateway', name: 'MCP Server Gateway', status: 'healthy', uptime: '100.00%', latency: chaosActive ? '840ms' : '310ms', cpu: chaosActive ? '38%' : '4.2%', memory: '45 MB', version: 'v1.4' }
  ];

  // Generate heatmap coordinates (Workers/Services vs Time intervals)
  // 8 Workers x 8 Hour Slots
  const workersList = ['Claude Code', 'Codex Dev', 'A2A Router', 'MCP Gateway', 'NATS Event Bus', 'Postgres DB', 'API Gateway', 'GUI Web'];
  const timeSlots = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];
  const heatmapData = workersList.flatMap((worker, wIdx) => {
    return timeSlots.map((time, tIdx) => {
      // Create some variance and spike it under chaos
      const seed = (wIdx * 7 + tIdx * 13 + currentTick) % 100;
      const workload = chaosActive 
        ? Math.min(100, Math.round(seed + 30 + Math.sin(currentTick) * 15))
        : Math.round(seed * 0.6 + 15);
      
      const claudeBase = 3800 + seed * 10 + (chaosActive ? 4000 : 0);
      const codexBase = 2400 + seed * 8 + (chaosActive ? 3000 : 0);
      const avgLatencyMs = worker.includes('Claude') ? Math.round(claudeBase) :
                           worker.includes('Codex') ? Math.round(codexBase) :
                           worker.includes('MCP') ? Math.round(300 + seed * 2) : Math.round(10 + seed * 0.5);
      const successPct = chaosActive ? Math.round(70 + seed * 0.25) : Math.round(94 + seed * 0.05);

      return {
        worker,
        time,
        workload,
        avgLatencyMs,
        successPct
      };
    });
  });

  res.json({
    chaosActive,
    history: historyTicks,
    microservices,
    heatmap: heatmapData,
    workers: workersList,
    timeSlots
  });
});

// Unified health and telemetry metrics endpoint
const getMetricsHandler = (req: any, res: any) => {
  metricSeconds++;
  
  const multiplier = chaosActive ? 2.5 : 1.0;
  const cpuPoints = Array.from({ length: 15 }, (_, i) => Math.min(100, Math.round((15 + 10 * Math.sin((metricSeconds + i) * 0.3) + (i % 3 === 0 ? 8 : 0)) * multiplier)));
  const memoryPoints = Array.from({ length: 15 }, (_, i) => Math.min(100, Math.round((42 + 2 * Math.cos((metricSeconds + i) * 0.1)) * multiplier)));
  const netInPoints = Array.from({ length: 15 }, (_, i) => Math.round((150 + 80 * Math.sin((metricSeconds + i) * 0.2)) * multiplier));
  const netOutPoints = Array.from({ length: 15 }, (_, i) => Math.round((90 + 40 * Math.cos((metricSeconds + i) * 0.25)) * multiplier));

  res.json({
    cpuUsage: cpuPoints,
    memoryUsage: memoryPoints,
    diskUsage: 54.2,
    networkIn: netInPoints,
    networkOut: netOutPoints,
    queueDepth: db.getTasks().filter(t => t.status === 'pending' || t.status === 'running').length,
    activeAgents: db.getAgents().filter(a => a.status === 'running').length,
    runningContainers: db.getContainerServices().filter(s => s.status === 'running').length,
    serviceHealth: {
      'gui-web': chaosActive ? 'degraded' : 'healthy',
      'runtime-api': chaosActive ? 'degraded' : 'healthy',
      'postgres-db': 'healthy',
      'nats-bus': 'healthy',
      'claude-code-worker': chaosActive ? 'degraded' : 'healthy'
    }
  });
};

app.get('/api/metrics', getMetricsHandler);
app.get('/api/observability/metrics', getMetricsHandler);

// ==========================================
// 10. Runtime Configurations
// ==========================================
app.get('/api/config/secrets', (req, res) => {
  res.json({
    GEMINI_API_KEY: process.env.GEMINI_API_KEY ? '●●●●●●●●●●●●●●●●' : 'Not configured',
    APP_URL: process.env.APP_URL || 'http://localhost:3000',
    SYSTEM_ISOLATION: 'Enabled (Docker Volumes Mapped)',
    POLICY_TASK_MODE: 'autonomous-with-bounds',
    AUDIT_STORAGE: 'Durable persistent logs'
  });
});

app.post('/api/config/secrets', (req, res) => {
  // Config save endpoint (mock save to redact actual keys)
  db.addAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level: 'security',
    category: 'auth',
    message: 'Updated system credentials. Reloading container keys profiles.'
  });
  res.json({ success: true, message: 'Settings validated and saved successfully.' });
});

// ==========================================
// Vite Dev Server Integration
// ==========================================
async function startViteServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[DocOps Harness] Server executing on http://localhost:${PORT}`);
  });
}

startViteServer();
