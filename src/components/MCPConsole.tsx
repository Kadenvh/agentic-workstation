import React, { useState } from 'react';
import { Layers, Terminal, ToggleLeft, ToggleRight, Play, Book, RefreshCcw, Cpu, HelpCircle, CheckCircle } from 'lucide-react';
import { MCPServer, MCPProfile } from '../types';

interface MCPConsoleProps {
  servers: MCPServer[];
  profiles: MCPProfile[];
  onToggleServer: (id: string) => void;
  onAddServer: (name: string, image: string, ports: string[]) => void;
}

export default function MCPConsole({ servers, profiles, onToggleServer, onAddServer }: MCPConsoleProps) {
  const [selectedServer, setSelectedServer] = useState<MCPServer | null>(servers[0]);
  
  // Custom Server Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [image, setImage] = useState('');
  const [port, setPort] = useState('');

  // Tool Playground State
  const [selectedTool, setSelectedTool] = useState<string>('');
  const [playgroundArgs, setPlaygroundArgs] = useState('{\n  "path": "package.json"\n}');
  const [playgroundOutput, setPlaygroundOutput] = useState('');
  const [runningPlayground, setRunningPlayground] = useState(false);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !image.trim()) return;
    onAddServer(name, image, port ? [port] : []);
    setName('');
    setImage('');
    setPort('');
    setShowAddForm(false);
    alert(`Registered MCP service container "${name}". Initiating Docker Compose download.`);
  };

  const handleToggle = (id: string) => {
    onToggleServer(id);
    const updated = servers.find(s => s.id === id);
    if (updated && selectedServer?.id === id) {
      setSelectedServer({
        ...selectedServer,
        status: selectedServer.status === 'running' ? 'stopped' : 'running'
      });
    }
  };

  const handlePlaygroundCall = () => {
    if (!selectedServer || !selectedTool) return;
    setRunningPlayground(true);
    setPlaygroundOutput('Transmitting tool call request packets to container MCP gateway...');

    let parsedArgs = {};
    try {
      parsedArgs = JSON.parse(playgroundArgs);
    } catch (e) {
      setPlaygroundOutput('JSON Parse Error: Please provide valid stringified JSON arguments.');
      setRunningPlayground(false);
      return;
    }

    fetch('/api/mcp/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serverId: selectedServer.id,
        toolName: selectedTool,
        args: parsedArgs
      })
    })
      .then(res => res.json())
      .then(data => {
        setPlaygroundOutput(data.result);
        setRunningPlayground(false);
      })
      .catch(() => {
        setPlaygroundOutput('Error: MCP Gateway timed out. Verify container status.');
        setRunningPlayground(false);
      });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">MCP Server Gateway</h1>
          <p className="text-gray-400 text-sm mt-1">
            Centrally manage containerized Model Context Protocol (MCP) registries, security scopes, and live tool playrooms.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="mt-4 sm:mt-0 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs font-mono tracking-wide rounded transition flex items-center gap-2 self-start"
        >
          <Layers size={16} /> ADD CUSTOM MCP SERVER
        </button>
      </div>

      {showAddForm && (
        <form onSubmit={handleAddSubmit} className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 space-y-4">
          <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider">Mount Containerized MCP Daemon</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Server Identifier</label>
              <input
                type="text"
                required
                placeholder="e.g. postgres-mcp"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Docker Image Registry</label>
              <input
                type="text"
                required
                placeholder="mcp/postgres-server:v1.0"
                value={image}
                onChange={e => setImage(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Container Ports</label>
              <input
                type="text"
                placeholder="e.g. 5006:5006"
                value={port}
                onChange={e => setPort(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 text-xs">
            <button type="button" onClick={() => setShowAddForm(false)} className="px-3 py-1.5 bg-zinc-800 text-gray-300 rounded">Cancel</button>
            <button type="submit" className="px-4 py-1.5 bg-emerald-600 text-white font-semibold rounded">Deploy Daemon</button>
          </div>
        </form>
      )}

      {/* Main split dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
        {/* Left Side: Server lists and profiles definitions */}
        <div className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-4 overflow-y-auto h-full">
          <span className="text-[9px] uppercase font-mono text-gray-500 block font-bold">Exposed MCP Daemons</span>
          {servers.map(srv => (
            <div
              key={srv.id}
              onClick={() => {
                setSelectedServer(srv);
                if (srv.tools.length > 0) setSelectedTool(srv.tools[0].name);
              }}
              className={`p-3 rounded-lg border transition cursor-pointer flex items-center justify-between ${
                selectedServer?.id === srv.id
                  ? 'bg-zinc-950 border-emerald-500/30 text-white'
                  : 'bg-transparent border-transparent text-gray-400 hover:bg-zinc-850 hover:text-white'
              }`}
            >
              <div className="truncate pr-2">
                <span className="text-xs font-semibold block">{srv.name}</span>
                <span className="text-[9px] text-gray-500 font-mono block truncate">{srv.image}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`h-2 w-2 rounded-full ${srv.status === 'running' ? 'bg-emerald-400' : 'bg-red-500'}`} />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggle(srv.id);
                  }}
                  className="p-1 bg-zinc-900 hover:bg-zinc-800 rounded border border-zinc-850"
                >
                  <Cpu size={12} className={srv.status === 'running' ? 'text-emerald-400' : 'text-zinc-500'} />
                </button>
              </div>
            </div>
          ))}

          {/* Connected Profiles List */}
          <div className="border-t border-zinc-800 pt-4 mt-4 space-y-3">
            <span className="text-[9px] uppercase font-mono text-gray-500 block font-bold">Standard profiles</span>
            {profiles.map(p => (
              <div key={p.id} className="bg-zinc-950 border border-zinc-850 rounded p-3 text-xs space-y-2">
                <div className="flex justify-between font-mono">
                  <span className="text-white font-semibold">{p.name}</span>
                  <span className="text-zinc-500 text-[10px]">{p.servers.length} daemons</span>
                </div>
                <p className="text-gray-400 text-[11px] line-clamp-2">{p.description}</p>
                <div className="flex flex-wrap gap-1">
                  {p.allowedTools.slice(0, 3).map(t => (
                    <span key={t} className="px-1 py-0.5 bg-zinc-900 text-sky-400 text-[9px] font-mono rounded">
                      {t}
                    </span>
                  ))}
                  {p.allowedTools.length > 3 && <span className="text-gray-600 text-[9px] self-center">+{p.allowedTools.length - 3} more</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Side: Tools list and interactive sandbox call simulator */}
        <div className="lg:col-span-8 bg-zinc-900 border border-zinc-800 rounded-lg p-6 overflow-y-auto h-full space-y-6">
          {selectedServer ? (
            <>
              {/* Header inside pane */}
              <div className="flex justify-between items-start border-b border-zinc-800 pb-4">
                <div>
                  <h2 className="text-white text-base font-bold">{selectedServer.name}</h2>
                  <code className="text-gray-500 text-[10px] font-mono block mt-0.5">IMAGE: {selectedServer.image}</code>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                  selectedServer.status === 'running' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                    : 'bg-red-500/10 border-red-500/20 text-red-400'
                }`}>
                  {selectedServer.status.toUpperCase()}
                </span>
              </div>

              {/* Tools List section */}
              <div className="space-y-3">
                <span className="text-xs uppercase font-mono text-gray-400 font-bold block">Exposed APIs / Schema Tools</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selectedServer.tools.map(tool => (
                    <div key={tool.name} className="bg-zinc-950 border border-zinc-850 p-4 rounded-lg space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sky-400 font-mono text-xs font-semibold">{tool.name}</span>
                        <span className="px-1.5 py-0.5 bg-zinc-900 text-gray-500 text-[9px] rounded font-mono font-bold">TOOL</span>
                      </div>
                      <p className="text-gray-400 text-[11px] leading-relaxed">{tool.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interactive Tool Playground */}
              {selectedServer.status === 'running' && (
                <div className="bg-zinc-950 border border-zinc-850 rounded-lg p-5 space-y-4">
                  <h3 className="text-xs uppercase font-mono text-gray-400 font-bold border-b border-zinc-900 pb-2.5 flex items-center gap-1.5">
                    <Terminal size={14} className="text-emerald-400" /> Interactive MCP sandbox playroom
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3 text-xs">
                      <div className="space-y-1">
                        <span className="text-gray-400 block font-semibold">Select Tool to Test</span>
                        <select
                          value={selectedTool}
                          onChange={e => {
                            setSelectedTool(e.target.value);
                            // Auto fill dummy args based on tool name
                            if (e.target.value === 'read_file') setPlaygroundArgs('{\n  "path": "package.json"\n}');
                            else if (e.target.value === 'http_get') setPlaygroundArgs('{\n  "url": "https://api.github.com/repos/node/node"\n}');
                            else if (e.target.value === 'execute_command') setPlaygroundArgs('{\n  "command": "npm run test:crypto"\n}');
                            else setPlaygroundArgs('{\n}');
                          }}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1 text-gray-300 font-mono focus:outline-none"
                        >
                          <option value="">-- Choose Tool --</option>
                          {selectedServer.tools.map(t => (
                            <option key={t.name} value={t.name}>{t.name}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <span className="text-gray-400 block font-semibold">JSON Arguments Input</span>
                        <textarea
                          rows={4}
                          value={playgroundArgs}
                          onChange={e => setPlaygroundArgs(e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-gray-300 font-mono text-[11px] focus:outline-none resize-none"
                        />
                      </div>

                      <button
                        onClick={handlePlaygroundCall}
                        disabled={runningPlayground || !selectedTool}
                        className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 text-white font-semibold text-xs font-mono rounded transition flex items-center justify-center gap-1.5"
                      >
                        <Play size={12} /> EXECUTE PLAYGROUND CALL
                      </button>
                    </div>

                    {/* Output Box */}
                    <div className="space-y-1 text-xs">
                      <span className="text-gray-400 block font-semibold">Response JSON Object</span>
                      <pre className="w-full h-[180px] bg-zinc-900 border border-zinc-800 rounded p-3 text-[10px] text-gray-400 overflow-y-auto leading-relaxed select-all">
                        {playgroundOutput || '// Playground response packet logs will output here...'}
                      </pre>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center p-8 text-center h-full">
              <Layers size={48} className="text-zinc-700 animate-pulse" />
              <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider mt-4">Select MCP Daemon</h2>
              <p className="text-gray-500 text-xs mt-1">Select an active tool controller from the left lists to start sandbox playground runs.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
