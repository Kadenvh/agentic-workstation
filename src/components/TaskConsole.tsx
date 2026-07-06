import React, { useState, useEffect } from 'react';
import { Bot, Play, Pause, AlertCircle, CheckCircle2, Server, Terminal, Layers, Plus, Compass, Clock, GitCommit } from 'lucide-react';
import { Project, Agent, Task, MCPProfile } from '../types';

interface TaskConsoleProps {
  projects: Project[];
  agents: Agent[];
  mcpProfiles: MCPProfile[];
  tasks: Task[];
  onAddTask: (task: Omit<Task, 'id' | 'status' | 'createdTime' | 'updatedTime' | 'logs'>) => Promise<any>;
  onRunTask: (id: string) => void;
}

export default function TaskConsole({ projects, agents, mcpProfiles, tasks, onAddTask, onRunTask }: TaskConsoleProps) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(tasks[0]);
  const [showAddForm, setShowAddForm] = useState(false);

  // New Task Form
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [agentId, setAgentId] = useState('agent-claude');
  const [mode, setMode] = useState<'read-only' | 'propose-only' | 'write-approved' | 'autonomous-with-bounds'>('propose-only');
  const [mcpProfileId, setMcpProfileId] = useState('profile-standard');
  const [workflowType, setWorkflowType] = useState<'single' | 'planner-executor' | 'critic-reviewer'>('single');

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (tasks.length > 0 && !selectedTask) {
      setSelectedTask(tasks[0]);
    } else if (selectedTask) {
      // Keep selected task updated with fresh logs
      const updated = tasks.find(t => t.id === selectedTask.id);
      if (updated) setSelectedTask(updated);
    }
  }, [tasks]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !projectId) return;
    setLoading(true);

    const desc = workflowType === 'planner-executor' 
      ? `[Planner/Executor Orchestration] Codex starts by mapping the file tree and writing specifications. Claude executes code. Task description: ${description}`
      : workflowType === 'critic-reviewer'
      ? `[Critic/Reviewer Orchestration] Claude writes code drafts. Codex performs peer-reviews. OpenWiki summarizes change logs. Task description: ${description}`
      : description;

    const newTask = await onAddTask({
      projectId,
      title,
      description: desc,
      agentId,
      mode,
      mcpProfileId
    });

    setTitle('');
    setDescription('');
    setShowAddForm(false);
    setLoading(false);
    
    if (newTask) {
      setSelectedTask(newTask);
    }
  };

  const handleRun = (id: string) => {
    onRunTask(id);
    // Optimistic status update
    if (selectedTask?.id === id) {
      setSelectedTask({
        ...selectedTask,
        status: 'running',
        logs: [...selectedTask.logs, '[Workstation] Instantiating worker container. Request sent.']
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Task Workstation Cockpit</h1>
          <p className="text-gray-400 text-sm mt-1">
            Dispatch, control, and audit multi-agent code modification tasks inside isolated container environments.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="mt-4 sm:mt-0 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs font-mono tracking-wide rounded transition flex items-center gap-2 self-start"
        >
          <Plus size={16} /> SPAWN NEW TASK
        </button>
      </div>

      {showAddForm && (
        <form onSubmit={handleSubmit} className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 space-y-4">
          <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider">Configure Agent Operation Parameters</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Active Project</label>
              <select
                value={projectId}
                onChange={e => setProjectId(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white"
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Target Agent Container</label>
              <select
                value={agentId}
                onChange={e => setAgentId(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white"
              >
                {agents.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Security Policy Mode</label>
              <select
                value={mode}
                onChange={e => setMode(e.target.value as any)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white"
              >
                <option value="read-only">Read-Only (No write / commands)</option>
                <option value="propose-only">Propose-Only (Strict diff-before-write)</option>
                <option value="write-approved">Write-Approved (Staged commit approval gates)</option>
                <option value="autonomous-with-bounds">Autonomous (Runs validations automatically)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Connected MCP Profile</label>
              <select
                value={mcpProfileId}
                onChange={e => setMcpProfileId(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white"
              >
                {mcpProfiles.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Multi-Agent Workflow Archetype</label>
              <select
                value={workflowType}
                onChange={e => setWorkflowType(e.target.value as any)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white"
              >
                <option value="single">Single Isolated Agent Core</option>
                <option value="planner-executor">Planner / Executor Handoff (Codex + Claude)</option>
                <option value="critic-reviewer">Critic / Reviewer pipeline (Claude + Codex + OpenWiki)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Task Objective Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Implement Cryptographic Rotating Salt logic"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-700"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Task Context details</label>
            <textarea
              required
              placeholder="Describe what file elements should be analyzed or modified..."
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-700"
            />
          </div>

          <div className="flex justify-end gap-2 text-xs">
            <button type="button" onClick={() => setShowAddForm(false)} className="px-3 py-1.5 bg-zinc-800 text-gray-300 rounded">Cancel</button>
            <button type="submit" disabled={loading} className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-850 text-white font-semibold rounded">
              {loading ? 'Instantiating...' : 'Initialize Task'}
            </button>
          </div>
        </form>
      )}

      {/* Main Panel split layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
        {/* Left Column: Tasks Queue Selection */}
        <div className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-lg p-3 space-y-2 overflow-y-auto h-full">
          <span className="text-[9px] uppercase font-mono text-gray-500 block mb-2 px-2 font-bold">Active Workload Queue</span>
          {tasks.map(t => {
            const pr = projects.find(x => x.id === t.projectId);
            const ag = agents.find(x => x.id === t.agentId);
            return (
              <button
                key={t.id}
                onClick={() => setSelectedTask(t)}
                className={`w-full text-left p-3 rounded-lg border transition flex flex-col gap-2 ${
                  selectedTask?.id === t.id
                    ? 'bg-zinc-950 border-emerald-500/30'
                    : 'bg-transparent border-transparent text-gray-400 hover:bg-zinc-850 hover:text-white'
                }`}
              >
                <div className="flex items-start justify-between w-full">
                  <div>
                    <span className="text-xs font-semibold text-white block leading-snug line-clamp-1">{t.title}</span>
                    <span className="text-[9px] text-gray-500 font-mono uppercase mt-0.5 block">{pr?.name || 'Isolated'}</span>
                  </div>
                  <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono border ${
                    t.status === 'completed' 
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                      : t.status === 'awaiting-approval'
                      ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                      : t.status === 'running'
                      ? 'bg-sky-500/10 border-sky-500/20 text-sky-400'
                      : 'bg-zinc-800 border-zinc-700 text-gray-500'
                  }`}>
                    {t.status.replace('-', ' ').toUpperCase()}
                  </span>
                </div>
                
                <div className="flex justify-between items-center text-[9px] font-mono text-gray-500 border-t border-zinc-800/40 pt-1 w-full">
                  <span>Agent: {ag?.name || 'Core'}</span>
                  <span>{new Date(t.createdTime).toLocaleTimeString()}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Column: Execution details and flow charts */}
        <div className="lg:col-span-8 bg-zinc-900 border border-zinc-800 rounded-lg p-6 overflow-y-auto h-full space-y-6">
          {selectedTask ? (
            <>
              {/* Task Header info */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between border-b border-zinc-800 pb-4 gap-4">
                <div>
                  <h2 className="text-white text-base font-bold">{selectedTask.title}</h2>
                  <p className="text-gray-400 text-xs mt-1">{selectedTask.description}</p>
                </div>

                {selectedTask.status === 'pending' && (
                  <button
                    onClick={() => handleRun(selectedTask.id)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold font-mono text-xs rounded transition flex items-center gap-1.5 self-start shrink-0"
                  >
                    <Play size={12} /> DISPATCH AGENT
                  </button>
                )}
              </div>

              {/* Multi Agent Visual flowchart logic */}
              <div className="bg-zinc-950 border border-zinc-850 p-4 rounded-lg space-y-3 font-mono">
                <span className="text-[10px] uppercase font-bold text-gray-500 flex items-center gap-1">
                  <Compass size={12} className="text-purple-400" /> Visual Multi-Agent Pipeline Graph
                </span>

                <div className="flex items-center justify-between py-4 px-2 max-w-xl mx-auto text-center text-[10px] text-gray-400">
                  <div className="space-y-1">
                    <div className="h-8 w-16 bg-zinc-900 border border-zinc-800 rounded flex items-center justify-center text-emerald-400 font-bold font-mono">
                      HERMES
                    </div>
                    <span className="text-[8px] uppercase">Cron Trigger</span>
                  </div>

                  <span className="text-zinc-700 font-bold">&gt;&gt;</span>

                  <div className="space-y-1">
                    <div className={`h-8 w-16 bg-zinc-900 rounded flex items-center justify-center font-bold font-mono border ${
                      selectedTask.description.includes('Planner') ? 'border-purple-500 text-purple-300 animate-pulse' : 'border-zinc-800 text-gray-500'
                    }`}>
                      CODEX
                    </div>
                    <span className="text-[8px] uppercase">Planner</span>
                  </div>

                  <span className="text-zinc-700 font-bold">&gt;&gt;</span>

                  <div className="space-y-1">
                    <div className={`h-8 w-16 bg-zinc-900 rounded flex items-center justify-center font-bold font-mono border ${
                      selectedTask.status === 'running' ? 'border-sky-500 text-sky-400 animate-pulse' : 'border-zinc-800 text-gray-500'
                    }`}>
                      CLAUDE
                    </div>
                    <span className="text-[8px] uppercase">Executor</span>
                  </div>

                  <span className="text-zinc-700 font-bold">&gt;&gt;</span>

                  <div className="space-y-1">
                    <div className="h-8 w-16 bg-zinc-900 border border-zinc-800 rounded flex items-center justify-center text-amber-500 font-bold font-mono">
                      GATE
                    </div>
                    <span className="text-[8px] uppercase">USER Diff</span>
                  </div>
                </div>
              </div>

              {/* Streaming Output terminal log */}
              <div className="space-y-2">
                <span className="text-xs uppercase font-mono text-gray-400 font-bold block flex items-center gap-1.5">
                  <Terminal size={14} className="text-emerald-400" /> Container Job Stream Logs
                </span>

                <div className="w-full bg-zinc-950 rounded border border-zinc-850 p-4 font-mono text-[11px] text-gray-400 h-[280px] overflow-y-auto space-y-2 selection:bg-zinc-800">
                  {selectedTask.logs.map((log, idx) => (
                    <div key={idx} className="leading-relaxed">
                      <span className="text-zinc-600 mr-2">[{new Date(selectedTask.createdTime).toLocaleTimeString()}]</span>
                      <span className={log.includes('APPROVED') || log.includes('success') ? 'text-emerald-400 font-semibold' : log.includes('Calling') || log.includes('Context') ? 'text-sky-300' : 'text-gray-300'}>
                        {log}
                      </span>
                    </div>
                  ))}
                  {selectedTask.status === 'running' && (
                    <div className="animate-pulse text-sky-400 font-bold">
                      ▋ [Gemini Core Agent Execution in Progress...]
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center p-8 text-center h-full">
              <Bot size={48} className="text-zinc-700 animate-pulse" />
              <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider mt-4">Task Queue Idle</h2>
              <p className="text-gray-500 text-xs mt-1">Select or spawn an action task from the left workspace queue.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
