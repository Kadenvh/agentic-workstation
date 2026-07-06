import { useState } from 'react';
import { Shield, Settings, Key, Code, HelpCircle, Activity, Globe, FolderSync, CheckCircle2 } from 'lucide-react';
import { Agent, MCPProfile } from '../types';

interface AgentConsoleProps {
  agents: Agent[];
  mcpProfiles: MCPProfile[];
  onUpdateAgent: (id: string, updates: Partial<Agent>) => void;
}

export default function AgentConsole({ agents, mcpProfiles, onUpdateAgent }: AgentConsoleProps) {
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(agents[0]);
  const [compareMode, setCompareMode] = useState(false);

  const handlePermissionToggle = (permissionKey: 'allowShellCommands' | 'allowNetworkAccess' | 'allowFileWrite') => {
    if (!selectedAgent) return;
    const nextPermissions = {
      ...selectedAgent.permissions,
      [permissionKey]: !selectedAgent.permissions[permissionKey]
    };
    onUpdateAgent(selectedAgent.id, { permissions: nextPermissions });
    setSelectedAgent({
      ...selectedAgent,
      permissions: nextPermissions
    });
  };

  const handleAuthChange = (status: 'authorized' | 'blocked' | 'mock-mode') => {
    if (!selectedAgent) return;
    onUpdateAgent(selectedAgent.id, { authStatus: status });
    setSelectedAgent({
      ...selectedAgent,
      authStatus: status
    });
  };

  const handleProfileChange = (profileId: string) => {
    if (!selectedAgent) return;
    const nextPermissions = {
      ...selectedAgent.permissions,
      mcpProfileId: profileId
    };
    onUpdateAgent(selectedAgent.id, { permissions: nextPermissions });
    setSelectedAgent({
      ...selectedAgent,
      permissions: nextPermissions
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Agent Consoles</h1>
          <p className="text-gray-400 text-sm mt-1">
            Configuring isolated sandbox scopes, MCP capability trees, and secure A2A credentials profiles.
          </p>
        </div>
        <button
          onClick={() => setCompareMode(!compareMode)}
          className={`mt-4 sm:mt-0 px-3 py-1.5 rounded text-xs font-mono font-bold border transition ${
            compareMode ? 'bg-purple-950 border-purple-500 text-purple-300' : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-750'
          }`}
        >
          {compareMode ? 'EXIT COMPARE VIEW' : 'COMPARE ALL AGENTS'}
        </button>
      </div>

      {compareMode ? (
        /* Grid comparing all agents */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {agents.map(ag => (
            <div key={ag.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded bg-zinc-800 ${ag.status === 'idle' ? 'text-emerald-400' : 'text-gray-500'}`}>
                  <Code size={18} />
                </div>
                <div>
                  <h3 className="text-white text-sm font-semibold">{ag.name}</h3>
                  <span className="text-[10px] text-gray-500 font-mono">TYPE: {ag.type.toUpperCase()}</span>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[9px] uppercase font-mono font-bold text-gray-500 block">Capabilities</span>
                <div className="flex flex-wrap gap-1.5">
                  {ag.capabilities.slice(0, 3).map(cap => (
                    <span key={cap} className="px-1.5 py-0.5 bg-zinc-950 text-gray-400 border border-zinc-850 rounded text-[9px] font-mono">
                      {cap}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-800 text-[10px] font-mono space-y-1.5 text-gray-400">
                <div className="flex justify-between">
                  <span>Trust Score:</span>
                  <span className="text-emerald-400 font-bold">{ag.agentCard?.trustScore || 'N/A'}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Auth Mode:</span>
                  <span className="text-white font-semibold">{ag.authStatus.toUpperCase()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shell Cmds:</span>
                  <span className={ag.permissions.allowShellCommands ? 'text-emerald-400' : 'text-red-400'}>
                    {ag.permissions.allowShellCommands ? 'ALLOWED' : 'LOCKED'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Left list, right details layout */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
          {/* Agent selection rail */}
          <div className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-lg p-3 space-y-2 overflow-y-auto h-full">
            <span className="text-[9px] uppercase font-mono text-gray-500 block mb-2 px-2 font-bold">Available Sandbox Containers</span>
            {agents.map(ag => (
              <button
                key={ag.id}
                onClick={() => setSelectedAgent(ag)}
                className={`w-full text-left px-3 py-3 rounded-md transition border flex items-center justify-between ${
                  selectedAgent?.id === ag.id
                    ? 'bg-zinc-950 border-emerald-500/30 text-white'
                    : 'bg-transparent border-transparent text-gray-400 hover:bg-zinc-850 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <div className={`p-1.5 rounded ${
                    selectedAgent?.id === ag.id ? 'bg-zinc-900 text-emerald-400' : 'bg-zinc-800 text-gray-400'
                  }`}>
                    <Code size={14} />
                  </div>
                  <div className="truncate">
                    <span className="text-xs font-semibold block">{ag.name}</span>
                    <span className="text-[9px] text-gray-500 font-mono uppercase">{ag.type}</span>
                  </div>
                </div>

                <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono border ${
                  ag.status === 'idle'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                    : ag.status === 'offline'
                    ? 'bg-zinc-800 border-zinc-700 text-gray-500'
                    : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                }`}>
                  {ag.status.toUpperCase()}
                </span>
              </button>
            ))}
          </div>

          {/* Details screen */}
          <div className="lg:col-span-8 bg-zinc-900 border border-zinc-800 rounded-lg p-6 overflow-y-auto h-full space-y-6">
            {selectedAgent ? (
              <>
                {/* Agent Card Header */}
                <div className="flex flex-col md:flex-row md:items-start md:justify-between border-b border-zinc-800 pb-5 gap-4">
                  <div>
                    <h2 className="text-white text-lg font-bold">{selectedAgent.name}</h2>
                    <code className="text-gray-500 text-[10px] font-mono uppercase block mt-0.5">CONTAINER REPO: workspace/{selectedAgent.type}-worker</code>
                    <p className="text-gray-400 text-xs mt-3 leading-relaxed max-w-xl">{selectedAgent.description}</p>
                  </div>
                  
                  {/* Trust indicator */}
                  {selectedAgent.agentCard && (
                    <div className="bg-zinc-950 border border-zinc-800 rounded p-4 text-center font-mono shrink-0">
                      <div className="text-[10px] text-gray-500 uppercase font-semibold">Agent Trust Rating</div>
                      <div className="text-2xl font-bold text-emerald-400 mt-1">{selectedAgent.agentCard.trustScore}%</div>
                      <span className="text-[9px] text-zinc-500 block mt-0.5">Grade: {selectedAgent.agentCard.rating}</span>
                    </div>
                  )}
                </div>

                {/* Subgrid: Policies and AgentCard Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Box 1: Sandbox Policy Enforcement */}
                  <div className="space-y-4 bg-zinc-950/40 p-4 border border-zinc-850 rounded-lg">
                    <h3 className="text-xs uppercase font-mono text-gray-400 font-bold flex items-center gap-1.5">
                      <Shield size={14} className="text-emerald-400" /> Containment Permissions
                    </h3>
                    
                    <div className="space-y-3 pt-2">
                      <div className="flex items-center justify-between text-xs">
                        <div>
                          <span className="text-white block font-medium">Shell Commands Exec</span>
                          <span className="text-gray-500 text-[10px]">Permit agent to trigger CLI validation suites.</span>
                        </div>
                        <input
                          type="checkbox"
                          checked={selectedAgent.permissions.allowShellCommands}
                          onChange={() => handlePermissionToggle('allowShellCommands')}
                          className="rounded bg-zinc-950 border-zinc-800 text-emerald-600 focus:ring-0 cursor-pointer h-4 w-4"
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <div>
                          <span className="text-white block font-medium">External Net Access</span>
                          <span className="text-gray-500 text-[10px]">Permit API routing or tool network calls.</span>
                        </div>
                        <input
                          type="checkbox"
                          checked={selectedAgent.permissions.allowNetworkAccess}
                          onChange={() => handlePermissionToggle('allowNetworkAccess')}
                          className="rounded bg-zinc-950 border-zinc-800 text-emerald-600 focus:ring-0 cursor-pointer h-4 w-4"
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <div>
                          <span className="text-white block font-medium">Direct Filesystem Writes</span>
                          <span className="text-gray-500 text-[10px]">Permit direct file saves instead of staged diffs.</span>
                        </div>
                        <input
                          type="checkbox"
                          checked={selectedAgent.permissions.allowFileWrite}
                          onChange={() => handlePermissionToggle('allowFileWrite')}
                          className="rounded bg-zinc-950 border-zinc-800 text-emerald-600 focus:ring-0 cursor-pointer h-4 w-4"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Box 2: Gatekeeper & Credentials */}
                  <div className="space-y-4 bg-zinc-950/40 p-4 border border-zinc-850 rounded-lg">
                    <h3 className="text-xs uppercase font-mono text-gray-400 font-bold flex items-center gap-1.5">
                      <Settings size={14} className="text-sky-400" /> Credentials Gateway
                    </h3>

                    <div className="space-y-3 pt-2">
                      <div className="text-xs space-y-1">
                        <span className="text-gray-400 block font-semibold">Agent Access mode</span>
                        <div className="flex gap-2 text-[10px] font-mono">
                          {['authorized', 'blocked', 'mock-mode'].map((mode) => (
                            <button
                              key={mode}
                              onClick={() => handleAuthChange(mode as any)}
                              className={`px-2 py-1 rounded border capitalize font-semibold transition ${
                                selectedAgent.authStatus === mode
                                  ? 'bg-zinc-950 border-emerald-500/40 text-emerald-400'
                                  : 'bg-zinc-900 border-zinc-800 text-gray-500 hover:text-white'
                              }`}
                            >
                              {mode === 'mock-mode' ? 'Mock Simulation' : mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="text-xs space-y-1">
                        <span className="text-gray-400 block font-semibold">Connected MCP Profile</span>
                        <select
                          value={selectedAgent.permissions.mcpProfileId}
                          onChange={e => handleProfileChange(e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-850 rounded text-xs px-2.5 py-1 text-gray-300 font-mono"
                        >
                          {mcpProfiles.map(p => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Box 3: Cryptographic A2A AgentCard */}
                {selectedAgent.agentCard ? (
                  <div className="bg-zinc-950 border border-zinc-850 rounded-lg p-5 space-y-3 font-mono">
                    <div className="flex items-center justify-between border-b border-zinc-900 pb-2.5">
                      <h3 className="text-xs uppercase font-bold text-gray-400 flex items-center gap-1.5">
                        <Key size={14} className="text-purple-400" /> Dynamic cryptographic AgentCard
                      </h3>
                      <span className="px-1.5 py-0.5 rounded text-[8px] bg-purple-500/10 text-purple-400 border border-purple-500/20 uppercase font-bold">
                        A2A Peer Certified
                      </span>
                    </div>

                    <div className="text-[11px] space-y-2 text-gray-400">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <span className="text-gray-600 font-semibold block">SSH Public Authentication Key</span>
                          <span className="text-[9px] text-gray-500 block truncate select-all bg-zinc-900 p-1.5 rounded border border-zinc-850 mt-1 max-w-full">
                            {selectedAgent.agentCard.publicKey}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600 font-semibold block">Inter-Agent Cryptographic Signature</span>
                          <span className="text-[9px] text-purple-400 block truncate select-all bg-zinc-900 p-1.5 rounded border border-zinc-850 mt-1 max-w-full font-bold">
                            {selectedAgent.agentCard.signature}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-[10px]">
                        <div className="p-2 bg-zinc-900/50 rounded border border-zinc-850">
                          <span className="text-gray-500 block font-semibold uppercase text-[9px]">Token Pricing</span>
                          <span className="text-white font-medium block mt-0.5">{selectedAgent.agentCard.costPerToken}</span>
                        </div>
                        <div className="p-2 bg-zinc-900/50 rounded border border-zinc-850">
                          <span className="text-gray-500 block font-semibold uppercase text-[9px]">Handshake Routing</span>
                          <span className="text-white font-medium block mt-0.5">A2A Endpoint Active</span>
                        </div>
                        <div className="p-2 bg-zinc-900/50 rounded border border-zinc-850">
                          <span className="text-gray-500 block font-semibold uppercase text-[9px]">Discovery Signed</span>
                          <span className="text-emerald-400 font-bold block mt-0.5 flex items-center gap-1">
                            <CheckCircle2 size={12} /> VERIFIED
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-zinc-950/40 border border-zinc-850 rounded-lg p-5 text-center text-gray-500 text-xs font-mono py-8">
                    This agent does not feature a signed A2A AgentCard. Expose as peer agent via network profile.
                  </div>
                )}

                {/* Staggered Tags */}
                <div className="space-y-2">
                  <span className="text-xs uppercase font-mono text-gray-400 font-semibold block">Declared Skill Arrays</span>
                  <div className="flex flex-wrap gap-2">
                    {selectedAgent.capabilities.map(cap => (
                      <span key={cap} className="px-2.5 py-1 bg-zinc-950 text-gray-300 border border-zinc-850 rounded text-xs font-mono font-medium">
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center h-full">
                <Shield size={48} className="text-zinc-700" />
                <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider mt-4">Select Agent</h2>
                <p className="text-gray-500 text-xs mt-1">Select a sandbox agent container from the left sidebar panel.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
