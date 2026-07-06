import React, { useState, useEffect } from 'react';
import { 
  GitBranch, ArrowRight, Save, Plus, Trash2, 
  Settings, Bot, Cpu, Layers, Network, Activity, 
  FileText, Check, Play, RefreshCw, Layers3, Shuffle,
  Sparkles, HelpCircle, AlertTriangle, CheckCircle2,
  History, Zap, ExternalLink
} from 'lucide-react';
import { Project, Agent, MCPProfile, MCPServer, Workflow, WorkflowStep, Task } from '../types';

interface WorkflowComposerProps {
  projects: Project[];
  agents: Agent[];
  mcpProfiles: MCPProfile[];
  mcpServers: MCPServer[];
  tasks: Task[];
  onTriggerWorkflow: (id: string) => void;
  onNavigateToTasks: () => void;
}

export default function WorkflowComposer({ 
  projects, 
  agents, 
  mcpProfiles, 
  mcpServers,
  tasks,
  onTriggerWorkflow,
  onNavigateToTasks
}: WorkflowComposerProps) {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  
  // Create / Edit state
  const [editingName, setEditingName] = useState('');
  const [editingDesc, setEditingDesc] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  
  // Selected step details
  const [stepName, setStepName] = useState('');
  const [stepType, setStepType] = useState<'sequential' | 'parallel' | 'conditional' | 'handoff'>('sequential');
  const [stepAgentId, setStepAgentId] = useState('agent-claude');
  const [stepMcpProfile, setStepMcpProfile] = useState('profile-standard');
  const [stepDesc, setStepDesc] = useState('');
  const [stepClientMode, setStepClientMode] = useState<'subscription' | 'api'>('subscription');
  
  // Condition detail states
  const [condField, setCondField] = useState('test_exit_code');
  const [condOperator, setCondOperator] = useState<'equals' | 'contains'>('equals');
  const [condValue, setCondValue] = useState('0');
  const [condTrueStep, setCondTrueStep] = useState('');
  const [condFalseStep, setCondFalseStep] = useState('');
  
  // Next Step IDs for routing
  const [nextStepInput, setNextStepInput] = useState('');

  // Selected historic task for visual log viewer
  const [viewingTaskId, setViewingTaskId] = useState<string | null>(null);

  // Fetch all saved templates from DB
  const loadWorkflows = () => {
    setLoading(true);
    fetch('/api/workflows')
      .then(res => res.json())
      .then(data => {
        setWorkflows(data);
        if (data.length > 0) {
          const defaultWf = data[0];
          setSelectedWorkflow(defaultWf);
          setEditingName(defaultWf.name);
          setEditingDesc(defaultWf.description);
          setSelectedProjectId(defaultWf.projectId);
        }
        setLoading(false)
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    loadWorkflows();
  }, []);

  // Sync selected step details when selected step changes
  useEffect(() => {
    if (selectedWorkflow && selectedStepId) {
      const step = selectedWorkflow.steps.find(s => s.id === selectedStepId);
      if (step) {
        setStepName(step.name);
        setStepType(step.type);
        setStepAgentId(step.agentId);
        setStepMcpProfile(step.mcpProfileId || 'profile-standard');
        setStepDesc(step.description);
        setNextStepInput((step.nextStepIds || []).join(', '));
        
        // Extract clientMode if saved in dynamic field or step desc
        const stepAny = step as any;
        setStepClientMode(stepAny.clientMode || 'subscription');
        
        if (step.condition) {
          setCondField(step.condition.field);
          setCondOperator(step.condition.operator);
          setCondValue(step.condition.value);
          setCondTrueStep(step.condition.trueNextStepId || '');
          setCondFalseStep(step.condition.falseNextStepId || '');
        } else {
          setCondField('test_exit_code');
          setCondOperator('equals');
          setCondValue('0');
          setCondTrueStep('');
          setCondFalseStep('');
        }
      }
    } else {
      setStepName('');
      setStepDesc('');
      setNextStepInput('');
    }
  }, [selectedStepId, selectedWorkflow]);

  const handleSelectWorkflow = (wf: Workflow) => {
    setSelectedWorkflow(wf);
    setEditingName(wf.name);
    setEditingDesc(wf.description);
    setSelectedProjectId(wf.projectId);
    setSelectedStepId(null);
    setViewingTaskId(null);
  };

  // Add a new empty step to the canvas
  const handleAddStep = () => {
    if (!selectedWorkflow) return;
    
    const newId = `step-${Date.now()}`;
    // Position slightly offset from the center
    const x = 200 + Math.floor(Math.random() * 200);
    const y = 100 + Math.floor(Math.random() * 200);
    
    const newStep: WorkflowStep = {
      id: newId,
      name: `Step_${selectedWorkflow.steps.length + 1}`,
      type: 'sequential',
      agentId: 'agent-claude',
      mcpProfileId: 'profile-standard',
      description: 'Analyze workspace and process code block.',
      position: { x, y },
      nextStepIds: []
    };
    (newStep as any).clientMode = 'subscription';

    const updatedSteps = [...selectedWorkflow.steps, newStep];
    const updatedWf = {
      ...selectedWorkflow,
      steps: updatedSteps,
      startStepId: selectedWorkflow.startStepId || newId
    };

    setSelectedWorkflow(updatedWf);
    setSelectedStepId(newId);
  };

  // Delete active step
  const handleDeleteStep = (id: string) => {
    if (!selectedWorkflow) return;
    
    const updatedSteps = selectedWorkflow.steps.filter(s => s.id !== id);
    // Remove references in other steps nextStepIds and condition branches
    const cleanedSteps = updatedSteps.map(s => {
      let nextStepIds = s.nextStepIds?.filter(nid => nid !== id) || [];
      let condition = s.condition;
      if (condition) {
        condition = {
          ...condition,
          trueNextStepId: condition.trueNextStepId === id ? undefined : condition.trueNextStepId,
          falseNextStepId: condition.falseNextStepId === id ? undefined : condition.falseNextStepId
        };
      }
      return { ...s, nextStepIds, condition };
    });

    const startId = selectedWorkflow.startStepId === id 
      ? (cleanedSteps[0]?.id || '') 
      : selectedWorkflow.startStepId;

    setSelectedWorkflow({
      ...selectedWorkflow,
      steps: cleanedSteps,
      startStepId: startId
    });
    
    if (selectedStepId === id) {
      setSelectedStepId(null);
    }
  };

  // Shift node coordinates inside grid
  const handleShiftPosition = (axis: 'x' | 'y', delta: number) => {
    if (!selectedWorkflow || !selectedStepId) return;
    
    const updatedSteps = selectedWorkflow.steps.map(s => {
      if (s.id === selectedStepId) {
        const currentPos = s.position || { x: 100, y: 100 };
        return {
          ...s,
          position: {
            x: Math.max(0, currentPos.x + (axis === 'x' ? delta : 0)),
            y: Math.max(0, currentPos.y + (axis === 'y' ? delta : 0))
          }
        };
      }
      return s;
    });

    setSelectedWorkflow({
      ...selectedWorkflow,
      steps: updatedSteps
    });
  };

  // Auto-Arrange Pipeline Nodes in a clean Tree/Flow timeline
  const handleAutoArrange = () => {
    if (!selectedWorkflow || selectedWorkflow.steps.length === 0) return;

    const steps = [...selectedWorkflow.steps];
    const visited = new Set<string>();
    const queue: { id: string; depth: number }[] = [];

    // Find the starting node
    const startId = selectedWorkflow.startStepId || steps[0].id;
    queue.push({ id: startId, depth: 0 });

    const positions: { [id: string]: { x: number; y: number } } = {};
    const depthCount: { [depth: number]: number } = {};

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr.id)) continue;
      visited.add(curr.id);

      const step = steps.find(s => s.id === curr.id);
      if (!step) continue;

      const d = curr.depth;
      depthCount[d] = (depthCount[d] || 0) + 1;
      const indexAtDepth = depthCount[d] - 1;

      // Spacing layout: x is depth-based, y is index-based
      const x = 50 + d * 250;
      const y = 140 + indexAtDepth * 110;

      positions[curr.id] = { x, y };

      const nextIds = step.nextStepIds || [];
      nextIds.forEach(nid => {
        if (!visited.has(nid)) {
          queue.push({ id: nid, depth: d + 1 });
        }
      });
    }

    // Assign positions to orphans
    let orphanIdx = 0;
    steps.forEach(s => {
      if (!positions[s.id]) {
        positions[s.id] = {
          x: 50 + orphanIdx * 250,
          y: 380
        };
        orphanIdx++;
      }
    });

    const arrangedSteps = steps.map(s => ({
      ...s,
      position: positions[s.id] || s.position
    }));

    setSelectedWorkflow({
      ...selectedWorkflow,
      steps: arrangedSteps
    });
  };

  // Apply inputs and updates from sidebar form to active step state
  const handleApplyStepChanges = () => {
    if (!selectedWorkflow || !selectedStepId) return;

    // Parse comma-separated next step IDs
    const nextIds = nextStepInput
      .split(',')
      .map(s => s.trim())
      .filter(s => s.length > 0 && selectedWorkflow.steps.some(st => st.id === s));

    const updatedSteps = selectedWorkflow.steps.map(s => {
      if (s.id === selectedStepId) {
        const stepUpdate: WorkflowStep = {
          ...s,
          name: stepName || s.name,
          type: stepType,
          agentId: stepAgentId,
          mcpProfileId: stepMcpProfile,
          description: stepDesc,
          nextStepIds: nextIds
        };

        // Inject custom client mode wrapper dynamic property
        (stepUpdate as any).clientMode = stepClientMode;

        if (stepType === 'conditional') {
          stepUpdate.condition = {
            field: condField,
            operator: condOperator,
            value: condValue,
            trueNextStepId: condTrueStep || undefined,
            falseNextStepId: condFalseStep || undefined
          };
          // Link branches for SVG arrows
          const branchIds: string[] = [];
          if (condTrueStep) branchIds.push(condTrueStep);
          if (condFalseStep) branchIds.push(condFalseStep);
          stepUpdate.nextStepIds = branchIds;
        } else {
          delete stepUpdate.condition;
        }

        return stepUpdate;
      }
      return s;
    });

    setSelectedWorkflow({
      ...selectedWorkflow,
      steps: updatedSteps
    });
  };

  // Commit workflow definitions back to persistence database
  const handleSaveWorkflow = async () => {
    if (!selectedWorkflow) return;
    setLoading(true);

    const payload = {
      name: editingName,
      description: editingDesc,
      projectId: selectedProjectId,
      steps: selectedWorkflow.steps,
      startStepId: selectedWorkflow.startStepId,
      version: selectedWorkflow.version + 1
    };

    try {
      const res = await fetch(`/api/workflows/${selectedWorkflow.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      setWorkflows(workflows.map(w => w.id === data.id ? data : w));
      setSelectedWorkflow(data);
      alert('Visual workflow template saved and versioned successfully!');
    } catch (e) {
      alert('Error updating workflow template.');
    } finally {
      setLoading(false);
    }
  };

  // Create a clean new workflow template
  const handleCreateNewWorkflow = async () => {
    setLoading(true);
    const newWfPayload = {
      name: 'New Custom Pipeline',
      description: 'A newly structured multi-agent pipeline workflow.',
      projectId: projects[0]?.id || 'proj-1',
      version: 1,
      steps: [
        {
          id: 'step-init',
          name: 'Initialize',
          type: 'sequential',
          agentId: 'agent-claude',
          mcpProfileId: 'profile-standard',
          description: 'Initialize pipeline context and files.',
          nextStepIds: [],
          position: { x: 100, y: 150 }
        }
      ],
      startStepId: 'step-init'
    };

    try {
      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newWfPayload)
      });
      const data = await res.json();
      setWorkflows([...workflows, data]);
      setSelectedWorkflow(data);
      setEditingName(data.name);
      setEditingDesc(data.description);
      setSelectedProjectId(data.projectId);
      setSelectedStepId('step-init');
    } catch (e) {
      alert('Error creating new workflow.');
    } finally {
      setLoading(false);
    }
  };

  // Delete workflow template
  const handleDeleteWorkflow = async () => {
    if (!selectedWorkflow) return;
    if (!confirm(`Are you sure you want to delete workflow template: "${selectedWorkflow.name}"?`)) return;

    setLoading(true);
    try {
      await fetch(`/api/workflows/${selectedWorkflow.id}`, { method: 'DELETE' });
      const nextWorkflows = workflows.filter(w => w.id !== selectedWorkflow.id);
      setWorkflows(nextWorkflows);
      if (nextWorkflows.length > 0) {
        handleSelectWorkflow(nextWorkflows[0]);
      } else {
        setSelectedWorkflow(null);
      }
    } catch (e) {
      alert('Failed to delete workflow.');
    } finally {
      setLoading(false);
    }
  };

  // Run/trigger the workflow inside the Task workbench
  const handleTriggerRun = () => {
    if (!selectedWorkflow) return;
    onTriggerWorkflow(selectedWorkflow.id);
    onNavigateToTasks();
  };

  // Get active workflow execution tasks from DB
  const workflowTasks = selectedWorkflow 
    ? tasks.filter(t => t.title.startsWith(`[WF] ${selectedWorkflow.name}`))
           .sort((a, b) => new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime())
    : [];

  const latestTask = workflowTasks[0];

  // Helper to determine step-by-step state in live canvas visualization
  const getStepExecutionState = (stepId: string, stepName: string): { status: 'idle' | 'running' | 'completed' | 'failed', message?: string } => {
    if (!latestTask) return { status: 'idle' };

    if (latestTask.status === 'completed') {
      return { status: 'completed' };
    }

    if (latestTask.status === 'failed') {
      // Find if this step is where it failed (i.e. was the final agent executing before fail)
      const lastLog = latestTask.logs[latestTask.logs.length - 1] || '';
      if (latestTask.agentId === selectedWorkflow?.steps.find(s => s.id === stepId)?.agentId) {
        return { status: 'failed', message: lastLog };
      }
      return { status: 'completed' };
    }

    if (latestTask.status === 'running') {
      // Find which step is currently executing by scanning the logs backwards for step names
      let activeStepIndex = -1;
      let targetStepIndex = selectedWorkflow?.steps.findIndex(s => s.id === stepId) ?? -1;

      for (let i = latestTask.logs.length - 1; i >= 0; i--) {
        const log = latestTask.logs[i];
        const match = selectedWorkflow?.steps.find(s => log.includes(`"${s.name}"`));
        if (match) {
          activeStepIndex = selectedWorkflow?.steps.findIndex(s => s.id === match.id) ?? -1;
          break;
        }
      }

      if (activeStepIndex === -1) {
        // Assume first step is running if nothing logged yet
        const isStart = selectedWorkflow?.startStepId === stepId;
        return isStart ? { status: 'running' } : { status: 'idle' };
      }

      if (targetStepIndex === activeStepIndex) {
        return { status: 'running' };
      } else if (targetStepIndex < activeStepIndex) {
        return { status: 'completed' };
      } else {
        return { status: 'idle' };
      }
    }

    return { status: 'idle' };
  };

  // Find the tools associated with the selected step profile
  const selectedProfileDetails = mcpProfiles.find(p => p.id === stepMcpProfile);
  const allowedToolsCount = selectedProfileDetails?.allowedTools?.length || 0;

  return (
    <div className="space-y-6">
      {/* Header Info Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[#141414] pb-5 select-none">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#141414] font-serif italic">Multi-Agent Workflow Composer</h1>
            <span className="px-1.5 py-0.5 bg-purple-100 text-purple-800 text-[9px] font-extrabold border border-purple-300 font-mono tracking-widest uppercase">
              v1.2 SUBSCRIPTION & LIVE STEPS
            </span>
          </div>
          <p className="text-gray-600 text-xs font-mono mt-1 uppercase tracking-wider">
            Graphically orchestrate sequential steps, A2A handoffs, condition forks, and parallel execution.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex gap-2">
          <button
            onClick={handleCreateNewWorkflow}
            className="px-4 py-2 bg-white text-[#141414] border border-[#141414] font-bold text-xs font-mono tracking-tight hover:bg-black/5 transition flex items-center gap-2"
          >
            <Plus size={14} /> NEW WORKFLOW
          </button>
          <button
            onClick={handleTriggerRun}
            disabled={!selectedWorkflow || selectedWorkflow.steps.length === 0}
            className="px-4 py-2 bg-[#141414] text-[#E4E3E0] border border-[#141414] font-bold text-xs font-mono tracking-wider hover:bg-black/80 transition flex items-center gap-2 disabled:opacity-40"
          >
            <Play size={14} /> DISPATCH FLOW AS TASK
          </button>
        </div>
      </div>

      {/* Editor Main Grid Panel */}
      <div className="grid grid-cols-12 gap-6 items-start">
        {/* Sidebar templates list & Config */}
        <div className="col-span-12 lg:col-span-3 space-y-4">
          {/* Saved Workflows Selector */}
          <div className="bg-white border border-[#141414] p-5">
            <h3 className="font-serif italic text-xs uppercase opacity-70 mb-3 tracking-widest font-bold flex items-center justify-between">
              <span>Template Registry</span>
              <GitBranch size={13} />
            </h3>
            <div className="space-y-1">
              {workflows.map(wf => (
                <button
                  key={wf.id}
                  onClick={() => handleSelectWorkflow(wf)}
                  className={`w-full text-left p-3 border text-xs font-mono transition flex justify-between items-center ${
                    selectedWorkflow?.id === wf.id
                      ? 'bg-[#141414] border-[#141414] text-[#E4E3E0] font-bold'
                      : 'bg-[#F0EFED] border-[#141414] text-[#141414] hover:bg-black/5'
                  }`}
                >
                  <div className="truncate pr-2">
                    <div className="truncate text-[11px] uppercase font-bold">{wf.name}</div>
                    <div className="text-[10px] opacity-70 mt-0.5 truncate">{wf.steps.length} Nodes • v{wf.version}</div>
                  </div>
                  <GitBranch size={12} className={selectedWorkflow?.id === wf.id ? 'text-[#E4E3E0]' : 'text-[#141414]/60'} />
                </button>
              ))}
              {workflows.length === 0 && (
                <div className="text-center p-4 text-[11px] font-mono opacity-50 bg-[#F0EFED] border border-dashed border-[#141414]">
                  No workflows found.
                </div>
              )}
            </div>
          </div>

          {/* Selected Template Properties */}
          {selectedWorkflow && (
            <div className="bg-white border border-[#141414] p-5 space-y-4">
              <h3 className="font-serif italic text-xs uppercase opacity-70 tracking-widest font-bold">Properties</h3>
              
              <div className="space-y-3 font-mono text-[11px]">
                <div>
                  <label className="block mb-1 text-[10px] font-bold uppercase opacity-60">Workflow Name</label>
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-[10px] font-bold uppercase opacity-60">Description Summary</label>
                  <textarea
                    rows={2}
                    value={editingDesc}
                    onChange={(e) => setEditingDesc(e.target.value)}
                    className="w-full p-2 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-[10px] font-bold uppercase opacity-60">Associated Workspace</label>
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono"
                  >
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>{p.name.toUpperCase()}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div className="border border-[#141414] p-2 bg-[#F0EFED] text-center">
                    <span className="block opacity-60">VERSION</span>
                    <strong className="text-xs font-bold font-mono">v{selectedWorkflow.version}</strong>
                  </div>
                  <div className="border border-[#141414] p-2 bg-[#F0EFED] text-center">
                    <span className="block opacity-60">START STEP</span>
                    <strong className="text-xs font-bold font-mono truncate block max-w-full">
                      {selectedWorkflow.steps.find(s => s.id === selectedWorkflow.startStepId)?.name || 'None'}
                    </strong>
                  </div>
                </div>

                <div className="flex gap-2 pt-2 border-t border-[#141414]">
                  <button
                    onClick={handleSaveWorkflow}
                    className="flex-1 py-2 bg-white hover:bg-black/5 text-[#141414] border border-[#141414] text-[10px] font-bold uppercase transition flex items-center justify-center gap-1.5"
                  >
                    <Save size={12} /> Save Template
                  </button>
                  <button
                    onClick={handleDeleteWorkflow}
                    className="px-2.5 py-2 bg-red-100 hover:bg-red-200 text-red-800 border border-red-300 text-[10px] font-bold uppercase transition flex items-center justify-center"
                    title="Delete Template"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Workflow Tasks Run History Panel */}
          {selectedWorkflow && (
            <div className="bg-white border border-[#141414] p-5">
              <h3 className="font-serif italic text-xs uppercase opacity-70 mb-3 tracking-widest font-bold flex items-center justify-between">
                <span>Execution History</span>
                <History size={13} />
              </h3>

              <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                {workflowTasks.map(task => (
                  <button
                    key={task.id}
                    onClick={() => setViewingTaskId(viewingTaskId === task.id ? null : task.id)}
                    className={`w-full text-left p-2.5 border text-[10px] font-mono transition block relative ${
                      viewingTaskId === task.id
                        ? 'bg-[#F0EFED] border-[#141414]'
                        : 'bg-white hover:bg-black/5 border-[#141414]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="truncate pr-1 uppercase">{task.id}</span>
                      <span className={`px-1 rounded-none text-[8px] font-extrabold uppercase border ${
                        task.status === 'completed'
                          ? 'bg-green-100 border-green-400 text-green-800'
                          : task.status === 'running'
                          ? 'bg-amber-100 border-amber-400 text-amber-800 animate-pulse'
                          : 'bg-red-100 border-red-400 text-red-800'
                      }`}>
                        {task.status}
                      </span>
                    </div>
                    <div className="text-[9px] opacity-60 mt-1 truncate">
                      {new Date(task.createdTime).toLocaleTimeString()} • {task.logs.length} Log Lines
                    </div>
                  </button>
                ))}
                {workflowTasks.length === 0 && (
                  <div className="text-center p-3 text-[10px] font-mono opacity-50 bg-[#F0EFED] border border-dashed border-[#141414]">
                    No past execution tasks found. Trigger the pipeline to start!
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Visual Canvas Board (Center) */}
        <div className="col-span-12 lg:col-span-6 border border-[#141414] bg-[#DDDCD9] p-2 select-none">
          <div className="flex items-center justify-between border-b border-[#141414] pb-2 mb-2 px-2 text-[10px] font-mono text-[#141414]">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-none inline-block border border-[#141414] ${
                latestTask?.status === 'running' ? 'bg-amber-500 animate-pulse' : 'bg-green-600'
              }`}></span>
              <span className="font-bold uppercase">
                {latestTask?.status === 'running' ? 'PIPELINE LIVE TELEMETRY RUNNING' : 'CANVAS DRAWING BOARD'}
              </span>
            </div>
            {latestTask && (
              <span className="font-bold text-[9px] text-purple-800 uppercase">
                LAST DISPATCH: {latestTask.id} ({latestTask.status})
              </span>
            )}
          </div>

          <div 
            className="w-full h-[400px] overflow-auto border border-[#141414] relative bg-white"
            style={{
              backgroundImage: 'radial-gradient(#141414 1px, transparent 1px)',
              backgroundSize: '20px 20px'
            }}
          >
            {selectedWorkflow ? (
              <div className="relative w-[1200px] h-[500px]">
                {/* SVG connection arrows */}
                <svg className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ zIndex: 1 }}>
                  <defs>
                    <marker
                      id="arrow"
                      viewBox="0 0 10 10"
                      refX="18"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#141414" />
                    </marker>
                  </defs>

                  {selectedWorkflow.steps.map(step => {
                    const startPos = step.position || { x: 100, y: 150 };
                    
                    // Render paths to standard nextStepIds
                    const nextIds = step.nextStepIds || [];
                    return nextIds.map(nid => {
                      const targetStep = selectedWorkflow.steps.find(s => s.id === nid);
                      if (!targetStep) return null;
                      const endPos = targetStep.position || { x: 300, y: 150 };

                      // Draw crisp straight connection paths
                      return (
                        <g key={`${step.id}-to-${nid}`}>
                          <line
                            x1={startPos.x + 80}
                            y1={startPos.y + 35}
                            x2={endPos.x + 80}
                            y2={endPos.y + 35}
                            stroke="#141414"
                            strokeWidth="1.5"
                            strokeDasharray={step.type === 'handoff' ? '4 4' : undefined}
                            markerEnd="url(#arrow)"
                          />
                          {step.type === 'conditional' && (
                            <text
                              x={(startPos.x + endPos.x) / 2 + 35}
                              y={(startPos.y + endPos.y) / 2 + 25}
                              className="font-mono font-bold text-[9px] fill-[#d97706] bg-white px-1"
                            >
                              {step.condition?.trueNextStepId === nid ? 'TRUE' : 'FALSE'}
                            </text>
                          )}
                        </g>
                      );
                    });
                  })}
                </svg>

                {/* Nodes rendering */}
                {selectedWorkflow.steps.map(step => {
                  const pos = step.position || { x: 100, y: 150 };
                  const isSelected = selectedStepId === step.id;
                  const isStartNode = selectedWorkflow.startStepId === step.id;
                  const liveState = getStepExecutionState(step.id, step.name);
                  
                  return (
                    <div
                      key={step.id}
                      onClick={() => setSelectedStepId(step.id)}
                      className={`absolute border p-3 bg-white shadow-none cursor-pointer select-none transition-all ${
                        isSelected 
                          ? 'border-[2px] border-black outline outline-2 outline-offset-1 outline-black' 
                          : liveState.status === 'running'
                          ? 'border-[2px] border-amber-500 bg-amber-500/5 shadow-[0_0_12px_rgba(245,158,11,0.2)] animate-pulse'
                          : liveState.status === 'completed'
                          ? 'border-emerald-600 bg-emerald-500/5'
                          : liveState.status === 'failed'
                          ? 'border-red-600 bg-red-500/5'
                          : 'border-[#141414]'
                      }`}
                      style={{
                        left: `${pos.x}px`,
                        top: `${pos.y}px`,
                        width: '185px',
                        height: '85px',
                        zIndex: 10
                      }}
                    >
                      {/* Node Header Row */}
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono text-[8px] font-bold text-gray-400 uppercase tracking-tight block truncate max-w-[80px]">
                          {step.id}
                        </span>
                        
                        <div className="flex gap-1 items-center">
                          {/* Live Status indicator icon */}
                          {liveState.status === 'running' && (
                            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block animate-ping" />
                          )}
                          {liveState.status === 'completed' && (
                            <CheckCircle2 size={10} className="text-emerald-600" />
                          )}
                          {liveState.status === 'failed' && (
                            <AlertTriangle size={10} className="text-red-600" />
                          )}

                          {isStartNode && (
                            <span className="px-1 py-0.2 bg-emerald-600 text-[#E4E3E0] text-[7px] font-extrabold uppercase leading-none border border-[#141414]">
                              START
                            </span>
                          )}
                          
                          <span className={`px-1 py-0.2 text-[7px] font-extrabold uppercase leading-none border border-[#141414] ${
                            step.type === 'handoff' 
                              ? 'bg-purple-100 text-purple-800'
                              : step.type === 'conditional'
                              ? 'bg-amber-100 text-amber-800'
                              : step.type === 'parallel'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {step.type}
                          </span>
                        </div>
                      </div>

                      {/* Step Name */}
                      <div className="font-mono text-[11px] font-extrabold truncate text-[#141414] uppercase flex items-center gap-1">
                        <span className="truncate">{step.name}</span>
                        {(step as any).clientMode === 'subscription' && (
                          <span className="shrink-0 text-[7px] px-1 bg-indigo-50 text-indigo-700 border border-indigo-200" title="Subscription protocol wrapper active">
                            SUB
                          </span>
                        )}
                      </div>

                      {/* Agent details */}
                      <div className="flex items-center gap-1 text-[10px] font-mono mt-1 text-gray-600 truncate">
                        <Bot size={11} className="text-[#141414]/70 shrink-0" />
                        <span className="truncate">{agents.find(a => a.id === step.agentId)?.name || step.agentId}</span>
                      </div>

                      {/* Live message tooltip */}
                      {liveState.status === 'running' && (
                        <div className="absolute -bottom-7 left-0 right-0 bg-amber-500 text-white font-mono text-[8px] px-1 py-0.5 text-center truncate border border-[#141414] z-50">
                          EXECUTING Autonomous bounds...
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center p-6 text-gray-500 font-mono">
                <Settings size={32} className="animate-spin mb-2 text-[#141414]/30" />
                <span>SELECT OR CREATE A MULTI-AGENT WORKFLOW TO BEGIN</span>
              </div>
            )}
          </div>

          {selectedWorkflow && (
            <div className="flex justify-between items-center mt-3 bg-white p-3 border border-[#141414] select-none">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleAddStep}
                  className="px-3 py-1.5 bg-[#141414] text-[#E4E3E0] font-bold text-[10px] font-mono uppercase tracking-tight hover:bg-black/85 transition flex items-center gap-1.5"
                >
                  <Plus size={12} /> ADD STEP NODE
                </button>
                <button
                  onClick={handleAutoArrange}
                  className="px-3 py-1.5 bg-white text-[#141414] border border-[#141414] font-bold text-[10px] font-mono uppercase tracking-tight hover:bg-black/5 transition flex items-center gap-1.5"
                  title="Automatically snap nodes into a clean sequence flow"
                >
                  <Sparkles size={12} /> AUTO-ARRANGE
                </button>
                {selectedStepId && (
                  <button
                    onClick={() => handleDeleteStep(selectedStepId)}
                    className="px-3 py-1.5 bg-red-100 text-red-800 border border-red-300 font-bold text-[10px] font-mono uppercase tracking-tight hover:bg-red-200 transition flex items-center gap-1"
                  >
                    <Trash2 size={12} /> REMOVE STEP
                  </button>
                )}
              </div>

              {/* Coordinates Shifter Control */}
              {selectedStepId && (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[9px] uppercase font-bold text-gray-500">SHIFT COORDS:</span>
                  <div className="flex gap-1 font-mono text-[10px]">
                    <button
                      onClick={() => handleShiftPosition('x', -20)}
                      className="px-2 py-1 border border-[#141414] bg-[#F0EFED] hover:bg-black/5 font-extrabold"
                      title="Left"
                    >
                      X-
                    </button>
                    <button
                      onClick={() => handleShiftPosition('x', 20)}
                      className="px-2 py-1 border border-[#141414] bg-[#F0EFED] hover:bg-black/5 font-extrabold"
                      title="Right"
                    >
                      X+
                    </button>
                    <button
                      onClick={() => handleShiftPosition('y', -20)}
                      className="px-2 py-1 border border-[#141414] bg-[#F0EFED] hover:bg-black/5 font-extrabold"
                      title="Up"
                    >
                      Y-
                    </button>
                    <button
                      onClick={() => handleShiftPosition('y', 20)}
                      className="px-2 py-1 border border-[#141414] bg-[#F0EFED] hover:bg-black/5 font-extrabold"
                      title="Down"
                    >
                      Y+
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Selected Step Properties & Details Panel (Right) */}
        <div className="col-span-12 lg:col-span-3">
          <div className="bg-white border border-[#141414] p-5 space-y-4">
            <h3 className="font-serif italic text-xs uppercase opacity-70 tracking-widest font-bold">Node Settings</h3>
            
            {selectedWorkflow && selectedStepId ? (
              <div className="space-y-4 font-mono text-[11px]">
                <div className="bg-[#F0EFED] p-2.5 border border-[#141414] mb-2 flex justify-between items-center">
                  <div>
                    <span className="block text-[9px] font-bold opacity-60 uppercase mb-0.5">Active Node ID</span>
                    <strong className="text-xs tracking-tight font-extrabold">{selectedStepId}</strong>
                  </div>
                  {selectedWorkflow.startStepId !== selectedStepId && (
                    <button
                      onClick={() => {
                        setSelectedWorkflow({
                          ...selectedWorkflow,
                          startStepId: selectedStepId
                        });
                      }}
                      className="text-[8px] bg-white border border-[#141414] px-1.5 py-0.5 font-bold uppercase hover:bg-black/5"
                    >
                      SET START
                    </button>
                  )}
                </div>

                <div>
                  <label className="block mb-1 text-[10px] font-bold uppercase opacity-60">Step Title</label>
                  <input
                    type="text"
                    value={stepName}
                    onChange={(e) => setStepName(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono border border-black"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-[10px] font-bold uppercase opacity-60">Execution Pattern</label>
                  <select
                    value={stepType}
                    onChange={(e) => setStepType(e.target.value as any)}
                    className="w-full px-2 py-1.5 text-xs font-mono border border-black"
                  >
                    <option value="sequential">SEQUENTIAL RUNNER</option>
                    <option value="handoff">A2A HANDOFF</option>
                    <option value="conditional">IF/ELSE CONDITION</option>
                    <option value="parallel">PARALLEL WORKER</option>
                  </select>
                </div>

                {/* Subscription mode wrapper toggle */}
                <div>
                  <label className="block mb-1 text-[10px] font-bold uppercase opacity-60 flex items-center justify-between">
                    <span>Client Protocol Mode</span>
                    <Zap size={11} className="text-indigo-600" />
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[9px]">
                    <button
                      type="button"
                      onClick={() => setStepClientMode('subscription')}
                      className={`p-1.5 border text-center font-bold uppercase leading-tight ${
                        stepClientMode === 'subscription' 
                          ? 'bg-indigo-50 border-indigo-600 text-indigo-950 font-extrabold' 
                          : 'bg-[#F0EFED] border-gray-300 text-gray-500 hover:bg-black/5'
                      }`}
                    >
                      SUBSCRIPTION (Stateful)
                    </button>
                    <button
                      type="button"
                      onClick={() => setStepClientMode('api')}
                      className={`p-1.5 border text-center font-bold uppercase leading-tight ${
                        stepClientMode === 'api' 
                          ? 'bg-blue-50 border-blue-600 text-blue-950 font-extrabold' 
                          : 'bg-[#F0EFED] border-gray-300 text-gray-500 hover:bg-black/5'
                      }`}
                    >
                      STANDARD API (Stateless)
                    </button>
                  </div>
                  <span className="text-[9px] text-gray-500 block mt-1 uppercase leading-tight">
                    Stateful wraps Claude/Codex in a secure real-time WebSocket tunnel.
                  </span>
                </div>

                <div>
                  <label className="block mb-1 text-[10px] font-bold uppercase opacity-60">Responsible Agent</label>
                  <select
                    value={stepAgentId}
                    onChange={(e) => setStepAgentId(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono border border-black"
                  >
                    {agents.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block mb-1 text-[10px] font-bold uppercase opacity-60">MCP Access Profile</label>
                  <select
                    value={stepMcpProfile}
                    onChange={(e) => setStepMcpProfile(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono border border-black"
                  >
                    {mcpProfiles.map(p => (
                      <option key={p.id} value={p.id}>{p.name.toUpperCase()}</option>
                    ))}
                  </select>

                  {/* Allowed MCP Tools indicator log */}
                  {selectedProfileDetails && (
                    <div className="mt-2 bg-[#F0EFED] p-2 border border-gray-300 text-[10px]">
                      <div className="font-bold uppercase text-[9px] text-gray-600 flex justify-between">
                        <span>Profile Tools ({allowedToolsCount})</span>
                        <span>MCP servers: {selectedProfileDetails.servers.length}</span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {selectedProfileDetails.allowedTools?.map(tool => (
                          <span key={tool} className="px-1 py-0.5 bg-white text-gray-700 text-[8px] font-mono border border-gray-200">
                            {tool}
                          </span>
                        ))}
                        {allowedToolsCount === 0 && (
                          <span className="text-gray-400 italic text-[9px]">No bound tools. Read-only profile.</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block mb-1 text-[10px] font-bold uppercase opacity-60">Operation Description</label>
                  <textarea
                    rows={2}
                    value={stepDesc}
                    onChange={(e) => setStepDesc(e.target.value)}
                    className="w-full p-2 text-xs font-mono border border-black"
                  />
                </div>

                {/* Next steps inputs */}
                {stepType !== 'conditional' ? (
                  <div>
                    <label className="block mb-1 text-[10px] font-bold uppercase opacity-60">
                      Next Step ID(s) <span className="opacity-60">(comma-separated)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. step-2"
                      value={nextStepInput}
                      onChange={(e) => setNextStepInput(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs font-mono border border-black"
                    />
                    <span className="text-[8px] text-gray-500 block mt-0.5 uppercase leading-tight">
                      Valid ids: {selectedWorkflow.steps.filter(s => s.id !== selectedStepId).map(s => s.id).join(', ') || 'none'}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3 pt-2 border-t border-[#141414] bg-amber-500/5 p-2">
                    <span className="font-extrabold text-[10px] uppercase text-amber-700 flex items-center gap-1">
                      <Shuffle size={12} /> Condition Fork settings
                    </span>
                    
                    <div>
                      <label className="block mb-0.5 text-[9px] font-bold uppercase opacity-60">Status Check Field</label>
                      <input
                        type="text"
                        value={condField}
                        onChange={(e) => setCondField(e.target.value)}
                        className="w-full px-1.5 py-1 text-xs font-mono border border-black"
                        placeholder="test_exit_code"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block mb-0.5 text-[9px] font-bold uppercase opacity-60">Operator</label>
                        <select
                          value={condOperator}
                          onChange={(e) => setCondOperator(e.target.value as any)}
                          className="w-full px-1.5 py-1 text-xs font-mono border border-black"
                        >
                          <option value="equals">== EQUAL</option>
                          <option value="contains">CONTAINS</option>
                        </select>
                      </div>
                      <div>
                        <label className="block mb-0.5 text-[9px] font-bold uppercase opacity-60">Value</label>
                        <input
                          type="text"
                          value={condValue}
                          onChange={(e) => setCondValue(e.target.value)}
                          className="w-full px-1.5 py-1 text-xs font-mono border border-black"
                          placeholder="0"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block mb-0.5 text-[9px] font-bold uppercase opacity-60 text-emerald-800">Branch IF TRUE (ID)</label>
                      <select
                        value={condTrueStep}
                        onChange={(e) => setCondTrueStep(e.target.value)}
                        className="w-full px-1.5 py-1 text-xs font-mono border border-black text-emerald-900 bg-white"
                      >
                        <option value="">-- SELECT TARGET --</option>
                        {selectedWorkflow.steps.filter(s => s.id !== selectedStepId).map(s => (
                          <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block mb-0.5 text-[9px] font-bold uppercase opacity-60 text-red-800">Branch IF FALSE (ID)</label>
                      <select
                        value={condFalseStep}
                        onChange={(e) => setCondFalseStep(e.target.value)}
                        className="w-full px-1.5 py-1 text-xs font-mono border border-black text-red-900 bg-white"
                      >
                        <option value="">-- SELECT TARGET --</option>
                        {selectedWorkflow.steps.filter(s => s.id !== selectedStepId).map(s => (
                          <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <button
                  onClick={handleApplyStepChanges}
                  className="w-full py-2 bg-[#141414] hover:bg-black/85 text-[#E4E3E0] font-bold text-xs uppercase transition flex items-center justify-center gap-1.5 mt-2"
                >
                  <Check size={14} /> APPLY TO NODE
                </button>
              </div>
            ) : (
              <div className="text-center p-6 text-gray-500 font-mono text-xs uppercase">
                Select a step node on the canvas layout to configure its multi-agent behaviors, tools, and conditions.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Visual Live Execution Log Viewer inside Composer */}
      {selectedWorkflow && viewingTaskId && (
        <div className="border border-[#141414] bg-white p-5 space-y-3 font-mono">
          <div className="flex items-center justify-between border-b border-[#141414] pb-2">
            <div className="flex items-center gap-2 text-xs">
              <Activity className="animate-pulse text-amber-500 shrink-0" size={14} />
              <strong className="uppercase">LIVE TELEMETRY LOGS: {viewingTaskId}</strong>
            </div>
            <button
              onClick={onNavigateToTasks}
              className="text-[9px] font-bold border border-[#141414] bg-[#F0EFED] px-2 py-0.5 flex items-center gap-1 hover:bg-black/5 uppercase"
            >
              Open Workbench <ExternalLink size={10} />
            </button>
          </div>

          <div className="bg-[#141414] text-gray-300 p-4 h-[200px] overflow-y-auto text-[11px] space-y-1 select-text scrollbar-thin">
            {tasks.find(t => t.id === viewingTaskId)?.logs?.map((line, idx) => (
              <div key={idx} className="leading-relaxed hover:bg-white/5 transition px-1">
                <span className="text-[#888888] select-none mr-2">[{idx + 1}]</span>
                <span className={
                  line.includes('[Workflow Orchestrator]') 
                    ? 'text-indigo-400 font-bold' 
                    : line.includes('signature') || line.includes('handoff')
                    ? 'text-purple-400'
                    : line.includes('Evaluation') || line.includes('Branching')
                    ? 'text-amber-400'
                    : 'text-gray-300'
                }>{line}</span>
              </div>
            ))}
            {(tasks.find(t => t.id === viewingTaskId)?.logs?.length || 0) === 0 && (
              <div className="text-gray-500 italic text-center pt-8">Establishing terminal connection...</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
