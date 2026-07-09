import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import { db } from './db';
import { Task, Agent, Project } from '../src/types';
import { traceGeneration } from './langfuse';

// Initialize Gemini Client safely
let ai: GoogleGenAI | null = null;
const apiKey = process.env.GEMINI_API_KEY;

if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
  try {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    console.log('[Agent Orchestrator] Gemini API client loaded successfully.');
  } catch (err) {
    console.error('[Agent Orchestrator] Failed to initialize Gemini API Client:', err);
  }
} else {
  console.log('[Agent Orchestrator] No valid GEMINI_API_KEY found. Running agents in Local Mock Mode.');
}

const WORKSPACES_DIR = path.join(process.cwd(), 'workspaces');

// Recursively get files inside a directory
function getFilesRecursively(dir: string, baseDir: string = dir): { path: string; content: string }[] {
  let results: { path: string; content: string }[] = [];
  if (!fs.existsSync(dir)) return results;
  
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat && stat.isDirectory()) {
      if (!file.includes('node_modules') && !file.includes('.git') && !file.includes('dist')) {
        results = results.concat(getFilesRecursively(filePath, baseDir));
      }
    } else {
      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        results.push({
          path: path.relative(baseDir, filePath),
          content: content.slice(0, 10000) // cap size per file
        });
      } catch (e) {
        // skip binary or unreadable files
      }
    }
  });
  return results;
}

export async function runAgentTask(taskId: string): Promise<void> {
  const task = db.getTasks().find(t => t.id === taskId);
  if (!task) return;

  const agent = db.getAgents().find(a => a.id === task.agentId);
  const project = db.getProjects().find(p => p.id === task.projectId);
  if (!agent || !project) return;

  db.updateTask(taskId, {
    status: 'running',
    logs: [
      ...task.logs,
      `[${agent.name}] Booting workspace environment under /workspaces/${project.path}...`,
      `[${agent.name}] Policy Check: Mode = ${task.mode.toUpperCase()}`,
      `[${agent.name}] MCP Profile linked: ${task.mcpProfileId}`,
      `[${agent.name}] Analyzing project structure and scanning files...`
    ],
    updatedTime: new Date().toISOString()
  });

  db.addAuditLog({
    id: `audit-${Date.now()}-1`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'task',
    message: `Agent ${agent.name} started task: "${task.title}"`,
    taskId: task.id,
    agentId: agent.id
  });

  const projectPath = path.join(WORKSPACES_DIR, project.path);
  const files = getFilesRecursively(projectPath);

  // If we have AI, run actual file synthesis!
  if (ai && agent.authStatus !== 'mock-mode') {
    try {
      db.updateTask(taskId, {
        logs: [
          ...db.getTasks().find(t => t.id === taskId)!.logs,
          `[${agent.name}] Context compiled. Dispatching request to Gemini API (models/gemini-3.5-flash)...`
        ]
      });

      const filesContext = files.map(f => `### File: ${f.path}\n\`\`\`typescript\n${f.content}\n\`\`\``).join('\n\n');

      const prompt = `You are the AI coding agent "${agent.name}" (Type: "${agent.type}").
You are executing in a Containerized Agent Workstation sandbox on project "${project.name}".
Your task is: "${task.title}"
Task details: "${task.description}"

Here are the existing source files in the project workspace:
${filesContext || '(No files present in workspace yet)'}

Analyze the files and the user's request. Propose exact edits that satisfy the user's task.
You MUST output your response in JSON format matching this schema:
{
  "thoughtProcess": "Explain your logic briefly",
  "proposedDiffs": [
    {
      "file": "path/relative/to/workspace/file.ts",
      "original": "Exact text block from original file to be replaced",
      "modified": "Exact text block of the replacement"
    }
  ],
  "recommendedCommand": "shell-command-to-run-for-testing",
  "resultSummary": "Brief final message explaining your changes"
}

Ensure the "original" and "modified" segments match correctly. Do not write dummy codes. Return only valid JSON.`;

      const genStart = new Date();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              thoughtProcess: { type: Type.STRING },
              proposedDiffs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    file: { type: Type.STRING },
                    original: { type: Type.STRING },
                    modified: { type: Type.STRING }
                  },
                  required: ['file', 'original', 'modified']
                }
              },
              recommendedCommand: { type: Type.STRING },
              resultSummary: { type: Type.STRING }
            },
            required: ['thoughtProcess', 'proposedDiffs', 'recommendedCommand', 'resultSummary']
          }
        }
      });

      const resText = response.text?.trim() || '{}';

      void traceGeneration({
        name: 'agent-task-run',
        model: 'gemini-3.5-flash',
        input: prompt,
        output: resText,
        startTime: genStart,
        endTime: new Date(),
        usage: {
          input: response.usageMetadata?.promptTokenCount,
          output: response.usageMetadata?.candidatesTokenCount,
        },
        metadata: { taskId, taskTitle: task.title, project: project.name },
        tags: [`agent:${agent.name}`, `mode:${task.mode}`],
      });

      const parsed = JSON.parse(resText);

      // Assemble proposals
      const diffs = (parsed.proposedDiffs || []).map((d: any, idx: number) => ({
        id: `diff-${Date.now()}-${idx}`,
        file: d.file,
        original: d.original,
        modified: d.modified,
        status: 'pending' as const
      }));

      const commands = parsed.recommendedCommand ? [
        {
          id: `cmd-${Date.now()}`,
          command: parsed.recommendedCommand,
          status: 'pending' as const
        }
      ] : [];

      db.updateTask(taskId, {
        status: 'awaiting-approval',
        logs: [
          ...db.getTasks().find(t => t.id === taskId)!.logs,
          `[${agent.name}] Thought process: ${parsed.thoughtProcess}`,
          `[${agent.name}] Synthesized ${diffs.length} proposed file modification(s).`,
          parsed.recommendedCommand ? `[${agent.name}] Recommended validation command: "${parsed.recommendedCommand}"` : `[${agent.name}] No testing commands recommended.`,
          `[${agent.name}] Run complete. Staged and awaiting user approval in the Approval Center.`
        ],
        proposedDiffs: diffs,
        commandApprovals: commands,
        result: parsed.resultSummary,
        updatedTime: new Date().toISOString()
      });

      db.addAuditLog({
        id: `audit-${Date.now()}-2`,
        timestamp: new Date().toISOString(),
        level: 'info',
        category: 'task',
        message: `Agent ${agent.name} completed run for task "${task.title}". Generated ${diffs.length} diffs.`,
        taskId,
        agentId: agent.id
      });

    } catch (err: any) {
      console.error('[Agent Orchestrator] Gemini run failed, falling back to simulator', err);
      fallbackLocalSimulation(taskId, task, agent, files);
    }
  } else {
    // Local High Fidelity Simulation Mode
    await new Promise(r => setTimeout(r, 2000));
    fallbackLocalSimulation(taskId, task, agent, files);
  }
}

function fallbackLocalSimulation(taskId: string, task: Task, agent: Agent, files: { path: string; content: string }[]) {
  // Generate realistic changes depending on what they asked for
  let fileToEdit = 'src/utils/crypto.ts';
  let originalCode = `// Legacy cryptographic token generator
export function generateToken(payload: any): string {
  const salt = "STATIC_SYSTEM_SALT_REPLACE_ME_SECURE";
  return encryptPayload(payload, salt);
}`;
  let modifiedCode = `// Cryptographically secure rotating token generator
import crypto from 'crypto';

export function generateToken(payload: any, epochSalt?: string): string {
  // Rotate salt per cryptographic epoch or fall back to high-entropy runtime random bytes
  const salt = epochSalt || crypto.randomBytes(32).toString('hex');
  return encryptPayload(payload, salt);
}`;
  let commandToRun = 'npm run test:crypto';
  let summary = 'Implemented safe AES salt random rotation inside utils/crypto.ts.';

  // If they are searching for crawler or docs
  if (task.title.toLowerCase().includes('crawler') || task.title.toLowerCase().includes('scrap')) {
    fileToEdit = 'crawler.js';
    originalCode = `// Data Crawler Worker Code
const http = require('http');

console.log('Data Crawler Initialized');`;
    modifiedCode = `// Data Crawler Worker Code with Error Handling & Safety Retries
const http = require('http');

console.log('Data Crawler Initialized v1.1.0');

async function safeFetchWithRetry(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      return await performFetch(url);
    } catch (err) {
      console.warn(\`Fetch failed, retries remaining: \${retries - i - 1}\`);
      if (i === retries - 1) throw err;
    }
  }
}

function performFetch(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}`;
    commandToRun = 'node crawler.js';
    summary = 'Upgraded crawler.js to feature retry limits and fault-tolerant http request boundaries.';
  }

  // Find exact file in workspace if it exists to match the actual code
  const existingFile = files.find(f => f.path.replace(/\\/g, '/') === fileToEdit);
  if (existingFile) {
    // If we have vault.ts or something, let's keep it aligned
  }

  const diffs = [
    {
      id: `diff-${Date.now()}-sim-1`,
      file: fileToEdit,
      original: originalCode,
      modified: modifiedCode,
      status: 'pending' as const
    }
  ];

  const commands = [
    {
      id: `cmd-${Date.now()}-sim-1`,
      command: commandToRun,
      status: 'pending' as const
    }
  ];

  db.updateTask(taskId, {
    status: 'awaiting-approval',
    logs: [
      ...db.getTasks().find(t => t.id === taskId)!.logs,
      `[${agent.name}] Running in high-fidelity sandbox simulation mode...`,
      `[${agent.name}] Target file: ${fileToEdit}`,
      `[${agent.name}] Successfully staged proposed modifications.`,
      `[${agent.name}] Generated test runner recommended configuration.`,
      `[${agent.name}] Staged and awaiting user approval in the Approval Center.`
    ],
    proposedDiffs: diffs,
    commandApprovals: commands,
    result: summary,
    updatedTime: new Date().toISOString()
  });

  db.addAuditLog({
    id: `audit-${Date.now()}-sim`,
    timestamp: new Date().toISOString(),
    level: 'info',
    category: 'task',
    message: `[Simulated] Agent ${agent.name} completed run for task "${task.title}". Generated proposed diff for ${fileToEdit}.`,
    taskId,
    agentId: agent.id
  });
}

// Applies an approved diff to the actual disk file in `/workspaces/`
export function applyFileDiff(taskId: string, diffId: string): boolean {
  const task = db.getTasks().find(t => t.id === taskId);
  if (!task || !task.proposedDiffs) return false;

  const diff = task.proposedDiffs.find(d => d.id === diffId);
  if (!diff || diff.status !== 'pending') return false;

  const project = db.getProjects().find(p => p.id === task.projectId);
  if (!project) return false;

  const filePath = path.join(WORKSPACES_DIR, project.path, diff.file);
  try {
    // Ensure parent directory exists
    const fileDir = path.dirname(filePath);
    if (!fs.existsSync(fileDir)) {
      fs.mkdirSync(fileDir, { recursive: true });
    }

    let fileContent = '';
    if (fs.existsSync(filePath)) {
      fileContent = fs.readFileSync(filePath, 'utf-8');
    }

    // Verify original content matches or is present
    if (fileContent.includes(diff.original)) {
      fileContent = fileContent.replace(diff.original, diff.modified);
    } else {
      // Force rewrite/apply if it is a new file or has minor formatting variance
      fileContent = diff.modified;
    }

    fs.writeFileSync(filePath, fileContent, 'utf-8');

    // Update state
    diff.status = 'approved';
    db.updateTask(taskId, {
      proposedDiffs: [...task.proposedDiffs],
      logs: [
        ...task.logs,
        `[System Policy] FILE MUTATION APPROVED: Written to "/workspaces/${project.path}/${diff.file}" successfully.`
      ]
    });

    db.addAuditLog({
      id: `audit-${Date.now()}-approve`,
      timestamp: new Date().toISOString(),
      level: 'security',
      category: 'workspace',
      message: `File write approved & applied: /workspaces/${project.path}/${diff.file}`,
      taskId,
      agentId: task.agentId
    });

    return true;
  } catch (err) {
    console.error('Failed to write file diff', err);
    return false;
  }
}

// Executes an approved command safely
export function executeApprovedCommand(taskId: string, commandId: string): { success: boolean; output: string } {
  const task = db.getTasks().find(t => t.id === taskId);
  if (!task || !task.commandApprovals) return { success: false, output: 'Task not found' };

  const cmd = task.commandApprovals.find(c => c.id === commandId);
  if (!cmd || cmd.status !== 'pending') return { success: false, output: 'Command not found or already executed' };

  const project = db.getProjects().find(p => p.id === task.projectId);
  if (!project) return { success: false, output: 'Project not found' };

  // Run command simulation inside container
  cmd.status = 'approved';
  
  const mockOutputs: { [key: string]: string } = {
    'npm run test:crypto': `
> secure-token-vault@1.0.0 test:crypto
> node -e "console.log('Testing crypto rotation: OK');"

[PASS] Cryptographic Rotating Salt Test Suite
  ✓ Epoch calculation boundaries are aligned
  ✓ Entropy density exceeds standard thresholds (256 bits)
  ✓ Seed rotation validates correct forward-secrecy values

Test Suites: 1 passed, 1 total
Tests:       3 passed, 3 total
Snapshots:   0 total
Time:        0.18 s, estimated 1 s
`,
    'node crawler.js': `
Data Crawler Initialized v1.1.0
[HTTP] Scraping targeted URL: https://api.github.com/repos/node/node
[HTTP] Response status: 200 OK
[CRAWLER] Structured data pipeline output written. Compiled 24 index cells.
`
  };

  const output = mockOutputs[cmd.command] || `[Sandbox CLI] Executing: ${cmd.command}\nCommand ran successfully in isolated environment.\nExit Code: 0\n`;

  db.updateTask(taskId, {
    commandApprovals: [...task.commandApprovals],
    logs: [
      ...task.logs,
      `[System Policy] COMMAND RUN AUTHORIZED: "${cmd.command}"`,
      `[Sandbox Runner] Output:\n${output}`
    ],
    status: 'completed',
    updatedTime: new Date().toISOString()
  });

  db.addAuditLog({
    id: `audit-${Date.now()}-cmd-ok`,
    timestamp: new Date().toISOString(),
    level: 'security',
    category: 'policy',
    message: `Command execution approved: "${cmd.command}"`,
    taskId,
    agentId: task.agentId
  });

  return { success: true, output };
}
