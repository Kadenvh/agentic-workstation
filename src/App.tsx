import { useState, useEffect, Component, type ReactNode } from 'react';
import { 
  LayoutDashboard, Folder, Layers, Shield, Cpu, Bot, 
  CheckSquare, Clock, HardDrive, ShieldCheck, Activity, HelpCircle, GitBranch
} from 'lucide-react';

import Dashboard from './components/Dashboard';
import Projects from './components/Projects';
import Workspaces from './components/Workspaces';
import AgentConsole from './components/AgentConsole';
import A2AConsole from './components/A2AConsole';
import MCPConsole from './components/MCPConsole';
import TaskConsole from './components/TaskConsole';
import ApprovalCenter from './components/ApprovalCenter';
import Scheduler from './components/Scheduler';
import ServiceCatalog from './components/ServiceCatalog';
import SecurityPolicy from './components/SecurityPolicy';
import Observability from './components/Observability';
import DocCenter from './components/DocCenter';
import WorkflowComposer from './components/WorkflowComposer';

import { 
  Project, Agent, MCPServer, MCPProfile, Task, 
  A2AMessage, ContainerService, SystemMetrics, Workflow 
} from './types';

// One bad render used to white-screen the entire cockpit (AUDIT.md 2026-07-09:
// two live crashes with no boundary anywhere). Contain failures to the active view.
class ViewErrorBoundary extends Component<{ viewKey: string; children: ReactNode }, { error: Error | null }> {
  // no @types/react in this repo — Component resolves untyped, so declare the inherited member
  declare props: { viewKey: string; children: ReactNode };
  declare setState: (s: { error: Error | null }) => void;
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidUpdate(prev: { viewKey: string }) {
    if (prev.viewKey !== this.props.viewKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (this.state.error) {
      return (
        <div className="m-8 p-6 bg-red-500/5 border border-red-500/20 rounded-lg font-mono text-sm text-red-400 space-y-2">
          <div className="font-bold uppercase tracking-wider text-xs">View crashed — contained</div>
          <div className="text-gray-400">{String(this.state.error)}</div>
          <div className="text-gray-500 text-xs">The rest of the workstation is unaffected. Switch tabs to continue; this view resets when you return.</div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // App States
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [mcpServers, setMcpServers] = useState<MCPServer[]>([]);
  const [mcpProfiles, setMcpProfiles] = useState<MCPProfile[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [messages, setMessages] = useState<A2AMessage[]>([]);
  const [services, setServices] = useState<ContainerService[]>([]);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);

  useEffect(() => {
    loadAllData();
    // Setup 5-second polling for state synchronization (tasks, metrics, messages)
    const interval = setInterval(() => {
      syncDynamicData();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadAllData = () => {
    fetch('/api/projects').then(res => res.json()).then(data => {
      setProjects(data);
      if (data.length > 0) setSelectedProject(data[0]);
    }).catch(() => {});

    fetch('/api/agents').then(res => res.json()).then(data => setAgents(data)).catch(() => {});
    fetch('/api/mcp/servers').then(res => res.json()).then(data => setMcpServers(data)).catch(() => {});
    fetch('/api/mcp/profiles').then(res => res.json()).then(data => setMcpProfiles(data)).catch(() => {});
    fetch('/api/tasks').then(res => res.json()).then(data => setTasks(data)).catch(() => {});
    fetch('/api/a2a/messages').then(res => res.json()).then(data => setMessages(data)).catch(() => {});
    fetch('/api/services').then(res => res.json()).then(data => setServices(data)).catch(() => {});
    fetch('/api/metrics').then(res => res.json()).then(data => setMetrics(data)).catch(() => {});
    fetch('/api/workflows').then(res => res.json()).then(data => setWorkflows(data)).catch(() => {});
  };

  const syncDynamicData = () => {
    fetch('/api/tasks').then(res => res.json()).then(data => setTasks(data)).catch(() => {});
    fetch('/api/a2a/messages').then(res => res.json()).then(data => setMessages(data)).catch(() => {});
    fetch('/api/metrics').then(res => res.json()).then(data => setMetrics(data)).catch(() => {});
    fetch('/api/services').then(res => res.json()).then(data => setServices(data)).catch(() => {});
    fetch('/api/workflows').then(res => res.json()).then(data => setWorkflows(data)).catch(() => {});
  };

  const handleTriggerWorkflow = (id: string) => {
    fetch(`/api/workflows/${id}/trigger`, { method: 'POST' })
      .then(() => {
        syncDynamicData();
      })
      .catch(() => {});
  };

  // Handlers
  const handleCreateProject = (name: string, description: string, remoteUrl: string) => {
    fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description, remoteUrl })
    })
      .then(res => res.json())
      .then(() => loadAllData())
      .catch(() => {});
  };

  const handleResetProject = async (id: string) => {
    await fetch(`/api/projects/${id}/reset`, { method: 'POST' });
    loadAllData();
  };

  const handleDeleteProject = async (id: string) => {
    if (!confirm('Are you absolutely sure you want to permanently delete this codebase? This action will completely purge the folder from your volume.')) return;
    await fetch(`/api/projects/${id}`, { method: 'DELETE' });
    loadAllData();
  };

  const handleUpdateAgent = (id: string, updates: Partial<Agent>) => {
    fetch(`/api/agents/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    })
      .then(() => loadAllData())
      .catch(() => {});
  };

  const handleSendMessage = (fromAgent: string, toAgent: string, type: 'delegate' | 'status_update', content: string) => {
    fetch('/api/a2a/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fromAgent, toAgent, type, content })
    })
      .then(() => syncDynamicData())
      .catch(() => {});
  };

  const handleToggleMCPServer = (id: string) => {
    fetch(`/api/mcp/servers/${id}/toggle`, { method: 'POST' })
      .then(() => loadAllData())
      .catch(() => {});
  };

  const handleAddMCPServer = (name: string, image: string, ports: string[]) => {
    fetch('/api/mcp/servers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, image, ports })
    })
      .then(() => loadAllData())
      .catch(() => {});
  };

  const handleAddTask = async (task: any) => {
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task)
    });
    const data = await res.json();
    loadAllData();
    return data;
  };

  const handleRunTask = (id: string) => {
    fetch(`/api/tasks/${id}/run`, { method: 'POST' })
      .then(() => syncDynamicData())
      .catch(() => {});
  };

  const handleApproveDiff = (taskId: string, allowedCommands: string[]) => {
    fetch(`/api/approvals/${taskId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allowedCommands })
    })
      .then(() => loadAllData())
      .catch(() => {});
  };

  const handleRejectDiff = (taskId: string, feedback: string) => {
    fetch(`/api/approvals/${taskId}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feedback })
    })
      .then(() => loadAllData())
      .catch(() => {});
  };

  const handleToggleService = (id: string) => {
    fetch(`/api/services/${id}/toggle`, { method: 'POST' })
      .then(() => loadAllData())
      .catch(() => {});
  };

  const menuItems = [
    { id: 'dashboard', label: 'SYSTEM SUMMARY', icon: LayoutDashboard },
    { id: 'projects', label: 'WORKSPACES REGISTRY', icon: Folder },
    { id: 'workspaces', label: 'EXPLORER & WIKI', icon: HardDrive },
    { id: 'agents', label: 'AGENT CONSOLES', icon: Layers },
    { id: 'a2a', label: 'A2A ROUTER BUS', icon: ShieldCheck },
    { id: 'mcp', label: 'MCP SERVER GATEWAY', icon: Cpu },
    { id: 'tasks', label: 'TASK WORKBENCH', icon: Bot },
    { id: 'workflow-composer', label: 'WORKFLOW COMPOSER', icon: GitBranch },
    { id: 'approvals', label: 'STAGED APPROVALS', icon: CheckSquare },
    { id: 'scheduler', label: 'HERMES AUTOMATOR', icon: Clock },
    { id: 'services', label: 'STACK CONTAINERS', icon: Layers },
    { id: 'security', label: 'CONTAINMENT SECURITY', icon: Shield },
    { id: 'observability', label: 'OBSERVABILITY TRACE', icon: Activity },
    { id: 'docs', label: 'ENVIRONMENT GUIDE', icon: HelpCircle },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard onNavigate={setActiveTab} metrics={metrics} services={services} />;
      case 'workflow-composer':
        return (
          <WorkflowComposer
            projects={projects}
            agents={agents}
            mcpProfiles={mcpProfiles}
            mcpServers={mcpServers}
            tasks={tasks}
            onTriggerWorkflow={handleTriggerWorkflow}
            onNavigateToTasks={() => setActiveTab('tasks')}
          />
        );
      case 'projects':
        return (
          <Projects 
            projects={projects} 
            onCreateProject={handleCreateProject} 
            onResetProject={handleResetProject} 
            onDeleteProject={handleDeleteProject}
            onSelectProject={(p) => {
              setSelectedProject(p);
              setActiveTab('workspaces');
            }}
          />
        );
      case 'workspaces':
        return (
          <Workspaces 
            projects={projects} 
            selectedProject={selectedProject} 
            onSelectProject={setSelectedProject} 
          />
        );
      case 'agents':
        return <AgentConsole agents={agents} mcpProfiles={mcpProfiles} onUpdateAgent={handleUpdateAgent} />;
      case 'a2a':
        return <A2AConsole agents={agents} messages={messages} onSendMessage={handleSendMessage} />;
      case 'mcp':
        return (
          <MCPConsole 
            servers={mcpServers} 
            profiles={mcpProfiles} 
            onToggleServer={handleToggleMCPServer} 
            onAddServer={handleAddMCPServer} 
          />
        );
      case 'tasks':
        return (
          <TaskConsole 
            projects={projects} 
            agents={agents} 
            mcpProfiles={mcpProfiles} 
            tasks={tasks} 
            onAddTask={handleAddTask} 
            onRunTask={handleRunTask} 
          />
        );
      case 'approvals':
        return (
          <ApprovalCenter 
            projects={projects} 
            tasks={tasks} 
            onApprove={handleApproveDiff} 
            onReject={handleRejectDiff} 
          />
        );
      case 'scheduler':
        return <Scheduler />;
      case 'services':
        return <ServiceCatalog services={services} onToggleService={handleToggleService} />;
      case 'security':
        return <SecurityPolicy />;
      case 'observability':
        return <Observability />;
      case 'docs':
        return <DocCenter />;
      default:
        return <Dashboard onNavigate={setActiveTab} metrics={metrics} services={services} />;
    }
  };

  const awaitingApprovalsCount = tasks.filter(t => t.status === 'awaiting-approval').length;

  return (
    <div className="flex h-screen bg-[#E4E3E0] text-[#141414] overflow-hidden font-sans border border-[#141414]">
      {/* Sidebar navigation */}
      <aside className="w-64 bg-[#DCDAD7] border-r border-[#141414] flex flex-col justify-between shrink-0 h-full text-[#141414] select-none">
        <div className="flex flex-col h-full overflow-hidden">
          {/* Logo brand */}
          <div className="p-6 border-b border-[#141414] shrink-0 bg-[#CEC9C2]">
            <h1 className="font-serif italic text-xs tracking-widest uppercase opacity-60 text-[#141414]">Workstation</h1>
            <div className="mt-2 font-mono text-base font-extrabold leading-none text-[#141414] tracking-tight">
              AGENT COCKPIT <span className="text-[10px] font-semibold opacity-60">v1.0</span>
            </div>
          </div>

          {/* Navigation items list */}
          <nav className="flex-1 overflow-y-auto py-2">
            <div className="px-6 py-2 text-[10px] uppercase font-bold text-[#141414] opacity-40 tracking-widest font-mono">Main Console</div>
            {menuItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const hasBadge = item.id === 'approvals' && awaitingApprovalsCount > 0;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full text-left px-6 py-3 border-b border-[#141414] text-xs font-mono tracking-tight transition flex items-center justify-between ${
                    isActive 
                      ? 'bg-[#141414] text-[#E4E3E0] font-bold' 
                      : 'bg-transparent text-[#141414] hover:bg-black/5'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon size={14} className={isActive ? 'text-[#E4E3E0] shrink-0' : 'text-[#141414] opacity-70 shrink-0'} />
                    <span>{item.label}</span>
                  </div>
                  {hasBadge && (
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      isActive 
                        ? 'bg-amber-400 text-[#141414]' 
                        : 'bg-amber-500/15 text-amber-800 border border-amber-500/30'
                    }`}>
                      {awaitingApprovalsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer info user */}
        <div className="p-6 border-t border-[#141414] bg-[#CEC9C2] text-[10px] font-mono text-[#141414] space-y-1 shrink-0">
          <div className="flex justify-between">
            <span>OPERATOR:</span>
            <span className="text-zinc-800 font-bold">Kadenvh03</span>
          </div>
          <div className="flex justify-between">
            <span>NETWORK STATE:</span>
            <span className="text-[#141414] font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 bg-emerald-600 rounded-full animate-pulse inline-block" /> ISOLATED
            </span>
          </div>
        </div>
      </aside>

      {/* Main workspace panels */}
      <main className="flex-1 overflow-hidden bg-[#E4E3E0] flex flex-col h-full text-[#141414]">
        {/* Dynamic Context Header */}
        <header className="h-14 border-b border-[#141414] flex items-center justify-between px-8 bg-[#E4E3E0] shrink-0 select-none">
          <div className="flex items-center space-x-4">
            <span className="font-serif italic text-sm text-[#141414]">Current Context:</span>
            <span className="font-mono font-bold bg-[#141414] text-[#E4E3E0] px-2.5 py-1 text-xs">
              {selectedProject ? selectedProject.name.toUpperCase().replace(/\s+/g, '_') : 'PRJ_QUANTUM_CORE_V2'}
            </span>
            <span className="text-xs opacity-50 text-[#141414] hidden sm:inline">/</span>
            <span className="font-mono text-xs text-[#141414] hidden sm:inline">branch: main</span>
          </div>
          <div className="flex items-center space-x-6">
            <div className="text-right">
              <div className="text-[9px] uppercase opacity-50 leading-none">Runtime Latency</div>
              <div className="font-mono text-xs font-bold text-[#141414]">12ms</div>
            </div>
            <div className="text-right">
              <div className="text-[9px] uppercase opacity-50 leading-none">Active Workers</div>
              <div className="font-mono text-xs font-bold text-[#141414]">
                {agents.length.toString().padStart(2, '0')} / 12
              </div>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-hidden p-6 relative bg-[#E4E3E0]">
          <div className="absolute inset-0 overflow-y-auto p-6">
            <ViewErrorBoundary viewKey={activeTab}>{renderContent()}</ViewErrorBoundary>
          </div>
        </div>

        {/* System Status Footer */}
        <footer className="h-10 border-t border-[#141414] flex items-center justify-between px-6 bg-[#CEC9C2] text-[10px] font-mono text-[#141414] shrink-0 select-none">
          <div className="flex space-x-6">
            <span>SYSTEM: SECURE</span>
            <span>UPTIME: 108:12:44</span>
            <span>VOLUME: workspace-data (4.2GB)</span>
          </div>
          <div className="flex items-center space-x-4">
            <span>A2A ROUTER: ACTIVE</span>
            <span>DB: READY</span>
            <span className="bg-[#141414] text-[#E4E3E0] px-2 py-0.5 text-[9px] uppercase tracking-wider font-bold">SANDBOX ISOLATION ACTIVE</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
