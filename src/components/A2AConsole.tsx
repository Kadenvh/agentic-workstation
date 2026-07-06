import React, { useState } from 'react';
import { Layers, Send, Network, ShieldAlert, ArrowRight, HelpCircle, CheckCircle, FileText, UserPlus } from 'lucide-react';
import { Agent, A2AMessage } from '../types';

interface A2AConsoleProps {
  agents: Agent[];
  messages: A2AMessage[];
  onSendMessage: (fromAgent: string, toAgent: string, type: 'delegate' | 'status_update', content: string) => void;
}

export default function A2AConsole({ agents, messages, onSendMessage }: A2AConsoleProps) {
  const [selectedPeer, setSelectedPeer] = useState<Agent | null>(agents.find(a => a.id === 'agent-claude') || null);
  
  // Register Peer Form
  const [showRegForm, setShowRegForm] = useState(false);
  const [regName, setRegName] = useState('');
  const [regUrl, setRegUrl] = useState('');
  const [regKey, setRegKey] = useState('');
  const [regTrust, setRegTrust] = useState('medium');

  // New Message Form
  const [fromAg, setFromAg] = useState('agent-hermes');
  const [toAg, setToAg] = useState('agent-claude');
  const [msgContent, setMsgContent] = useState('');

  const [handshakeStatus, setHandshakeStatus] = useState<'idle' | 'pinging' | 'verified' | 'failed'>('idle');

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) return;
    setShowRegForm(false);
    setRegName('');
    setRegUrl('');
    setRegKey('');
    alert(`Registered External Peer: "${regName}" under sandbox routing rules.`);
  };

  const handleTestHandshake = () => {
    setHandshakeStatus('pinging');
    setTimeout(() => {
      setHandshakeStatus('verified');
    }, 1500);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgContent.trim()) return;
    onSendMessage(fromAg, toAg, 'delegate', msgContent);
    setMsgContent('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">A2A Router Console</h1>
          <p className="text-gray-400 text-sm mt-1">
            Monitoring Agent-to-Agent message routing cascades, peer handshakes, and trust delegations.
          </p>
        </div>
        <button
          onClick={() => setShowRegForm(!showRegForm)}
          className="mt-4 sm:mt-0 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs font-mono tracking-wide rounded transition flex items-center gap-2 self-start"
        >
          <UserPlus size={16} /> REGISTER A2A PEER
        </button>
      </div>

      {showRegForm && (
        <form onSubmit={handleRegister} className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 space-y-4">
          <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider">Register Remote A2A Peer Node</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Node / Peer Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Hermit-Core-West"
                value={regName}
                onChange={e => setRegName(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-700"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">A2A Endpoint URI</label>
              <input
                type="text"
                required
                placeholder="https://a2a.west.host/api/handshake"
                value={regUrl}
                onChange={e => setRegUrl(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-700 font-mono"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Public Signature Certification Key (ssh-rsa)</label>
            <textarea
              required
              placeholder="ssh-rsa AAAAB3NzaC1yc2EAAAADAQAB..."
              value={regKey}
              onChange={e => setRegKey(e.target.value)}
              rows={2}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-700 font-mono"
            />
          </div>
          <div className="flex justify-between items-center text-xs">
            <div className="flex items-center gap-1.5 text-gray-400">
              <span>Delegation Trust:</span>
              <select value={regTrust} onChange={e => setRegTrust(e.target.value)} className="bg-zinc-950 border border-zinc-800 rounded text-xs px-2 py-1 text-white">
                <option value="high">High (Full Write permissions)</option>
                <option value="medium">Medium (Requires manual diff approvals)</option>
                <option value="low">Low (Read-only capabilities check)</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowRegForm(false)} className="px-3 py-1.5 bg-zinc-800 text-gray-300 rounded">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-emerald-600 text-white font-semibold rounded">Connect Peer</button>
            </div>
          </div>
        </form>
      )}

      {/* Main split screen */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
        {/* Left Column: Handshake sandbox & Peer Cards */}
        <div className="lg:col-span-5 bg-zinc-900 border border-zinc-800 rounded-lg p-5 flex flex-col justify-between overflow-y-auto">
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="text-sm font-semibold text-white uppercase font-mono tracking-wider flex items-center gap-2">
                <Network size={16} className="text-purple-400" /> Peer Node Discovery
              </h2>
              <span className="text-xs text-gray-500 font-mono">A2A NETWORK: LOCALHOST</span>
            </div>

            {/* Selector */}
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-mono text-gray-400 block font-semibold">Select Agent Node</label>
              <select
                value={selectedPeer?.id || ''}
                onChange={e => setSelectedPeer(agents.find(a => a.id === e.target.value) || null)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded text-xs px-2.5 py-1.5 text-white font-mono"
              >
                {agents.filter(a => a.agentCard).map(a => (
                  <option key={a.id} value={a.id}>{a.name} ({a.type.toUpperCase()})</option>
                ))}
              </select>
            </div>

            {/* Handshake test console */}
            {selectedPeer && (
              <div className="bg-zinc-950 border border-zinc-850 rounded-lg p-4 space-y-3 font-mono">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-500 font-semibold">Discovery Endpoints:</span>
                  <button
                    onClick={handleTestHandshake}
                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-[10px] text-purple-400 hover:text-purple-300 font-bold rounded"
                  >
                    TEST SHAKEDOWN
                  </button>
                </div>

                <div className="text-[11px] space-y-1.5 text-gray-400 bg-zinc-900 p-3 rounded">
                  <div className="flex justify-between">
                    <span>Active Peer ID:</span>
                    <span className="text-white">{selectedPeer.agentCard?.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>A2A Status:</span>
                    <span className="text-emerald-400 font-bold">MUTUAL TRUST ROUTED</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Node Capability:</span>
                    <span className="text-purple-400 font-semibold uppercase">{selectedPeer.capabilities[0]}</span>
                  </div>
                </div>

                {/* Handshake verification statuses */}
                <div className="flex items-center gap-2 pt-2 border-t border-zinc-900 text-xs">
                  <span className="text-gray-500 font-semibold">Discovery Handshake:</span>
                  {handshakeStatus === 'idle' && (
                    <span className="text-gray-400 font-semibold text-[11px]">NOT TESTED</span>
                  )}
                  {handshakeStatus === 'pinging' && (
                    <span className="text-amber-400 animate-pulse font-semibold text-[11px]">NEGOTIATING KEYS...</span>
                  )}
                  {handshakeStatus === 'verified' && (
                    <span className="text-emerald-400 font-bold text-[11px] flex items-center gap-1">
                      <CheckCircle size={12} /> SHAKEDOWN SECURED
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Prompt trigger message simulator */}
          <form onSubmit={handleSend} className="border-t border-zinc-800 pt-5 mt-5 space-y-3">
            <span className="text-[10px] uppercase font-mono text-gray-500 block font-bold">Inject Simulated Delegation Packet</span>
            
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-[9px] font-mono text-gray-500 uppercase block font-semibold mb-1">Source Agent</label>
                <select value={fromAg} onChange={e => setFromAg(e.target.value)} className="w-full bg-zinc-950 border border-zinc-850 rounded px-2 py-1 text-white font-mono">
                  {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[9px] font-mono text-gray-500 uppercase block font-semibold mb-1">Target Agent</label>
                <select value={toAg} onChange={e => setToAg(e.target.value)} className="w-full bg-zinc-950 border border-zinc-850 rounded px-2 py-1 text-white font-mono">
                  {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="e.g. Please trigger documentation indexing scraper..."
                value={msgContent}
                onChange={e => setMsgContent(e.target.value)}
                className="flex-1 bg-zinc-950 border border-zinc-850 rounded text-xs text-white px-2.5 py-1.5 focus:outline-none font-mono"
              />
              <button type="submit" className="p-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold">
                <Send size={14} />
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Cascaded delegation trace logs */}
        <div className="lg:col-span-7 bg-zinc-900 border border-zinc-800 rounded-lg p-5 flex flex-col h-full overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4 shrink-0">
            <h2 className="text-sm font-semibold text-white uppercase font-mono tracking-wider flex items-center gap-2">
              <Layers size={16} /> Inter-Agent Message Streams
            </h2>
            <span className="text-xs text-gray-500 font-mono">NAT_BUS PORT: 4222</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {messages.map(msg => {
              const fromAgentObj = agents.find(a => a.id === msg.fromAgent);
              const toAgentObj = agents.find(a => a.id === msg.toAgent);
              return (
                <div key={msg.id} className="bg-zinc-950 border border-zinc-850 rounded p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-900 pb-2 gap-1">
                    <div className="flex items-center gap-1.5 text-xs font-mono">
                      <span className="text-purple-400 font-bold">{fromAgentObj?.name || msg.fromAgent}</span>
                      <ArrowRight size={12} className="text-gray-600" />
                      <span className="text-sky-400 font-bold">{toAgentObj?.name || msg.toAgent}</span>
                    </div>
                    <span className="text-[9px] text-gray-500 font-mono">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                  </div>

                  <p className="text-gray-300 text-xs font-mono leading-relaxed bg-zinc-900 p-2.5 rounded border border-zinc-850/50">
                    {msg.content}
                  </p>

                  {/* Attached artifacts */}
                  {msg.artifacts && msg.artifacts.length > 0 && (
                    <div className="border border-purple-900/30 bg-purple-950/10 rounded p-3 space-y-2">
                      <span className="text-[9px] uppercase font-mono text-purple-400 font-bold flex items-center gap-1">
                        <FileText size={10} /> Delegated Document Artifact
                      </span>
                      {msg.artifacts.map((art, aIdx) => (
                        <div key={aIdx} className="space-y-1">
                          <span className="text-[10px] text-white font-mono font-semibold block">{art.name}</span>
                          <pre className="text-[9px] text-gray-400 font-mono bg-zinc-950 p-2 rounded overflow-x-auto leading-relaxed max-h-[140px]">
                            {art.content}
                          </pre>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {messages.length === 0 && (
              <div className="text-center py-16 text-gray-500 text-xs font-mono">
                No active delegation streams inside event pipeline.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
