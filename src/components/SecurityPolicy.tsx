import { useState, useEffect } from 'react';
import { Shield, ShieldAlert, AlertTriangle, CheckCircle, RefreshCw, Layers } from 'lucide-react';
import { AuditLog } from '../types';

export default function SecurityPolicy() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [lockedDown, setLockedDown] = useState(false);

  useEffect(() => {
    loadAuditLogs();
  }, []);

  const loadAuditLogs = () => {
    fetch('/api/audit')
      .then(res => res.json())
      .then(data => setLogs(data))
      .catch(() => {});
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Containment Safety Auditor</h1>
          <p className="text-gray-400 text-sm mt-1">
            Real-time audit log streams recording files written, validated commands executed, and system actions.
          </p>
        </div>
        
        {/* Toggle lockdown */}
        <button
          onClick={() => setLockedDown(!lockedDown)}
          className={`mt-4 sm:mt-0 px-4 py-2 text-xs font-mono font-bold border rounded transition ${
            lockedDown 
              ? 'bg-red-950 border-red-500 text-red-300' 
              : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-750'
          }`}
        >
          {lockedDown ? 'LOCKDOWN ACTIVE (BLOCK ALL SHELLS)' : 'LOCKDOWN CONTAINEST'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
        {/* Left pane: lockdown settings */}
        <div className="lg:col-span-5 bg-zinc-900 border border-zinc-800 rounded-lg p-5 space-y-4 overflow-y-auto h-full">
          <span className="text-[9px] uppercase font-mono text-gray-500 block font-bold">Policy Blocklist Configuration</span>

          <div className="space-y-4 pt-2">
            <label className="flex items-center justify-between bg-zinc-950 p-4 border border-zinc-850 hover:border-zinc-800 rounded-lg cursor-pointer text-xs font-mono text-gray-300">
              <div>
                <span className="text-white font-semibold block">Block root execution</span>
                <span className="text-gray-500 text-[10px] mt-0.5 block">Prevent agents from running container scripts as root.</span>
              </div>
              <input type="checkbox" defaultChecked className="rounded bg-zinc-900 border-zinc-800 text-emerald-600 focus:ring-0" />
            </label>

            <label className="flex items-center justify-between bg-zinc-950 p-4 border border-zinc-850 hover:border-zinc-800 rounded-lg cursor-pointer text-xs font-mono text-gray-300">
              <div>
                <span className="text-white font-semibold block">Block npm postinstall scripts</span>
                <span className="text-gray-500 text-[10px] mt-0.5 block">Audit package installs before running postinstall life cycle triggers.</span>
              </div>
              <input type="checkbox" defaultChecked className="rounded bg-zinc-900 border-zinc-800 text-emerald-600 focus:ring-0" />
            </label>

            <label className="flex items-center justify-between bg-zinc-950 p-4 border border-zinc-850 hover:border-zinc-800 rounded-lg cursor-pointer text-xs font-mono text-gray-300">
              <div>
                <span className="text-white font-semibold block">Gate SSH Private Keys</span>
                <span className="text-gray-500 text-[10px] mt-0.5 block">Instantly alarm on any agent attempting to read guest ~/.ssh folder.</span>
              </div>
              <input type="checkbox" defaultChecked className="rounded bg-zinc-900 border-zinc-800 text-emerald-600 focus:ring-0" />
            </label>

            <label className="flex items-center justify-between bg-zinc-950 p-4 border border-zinc-850 hover:border-zinc-800 rounded-lg cursor-pointer text-xs font-mono text-gray-300">
              <div>
                <span className="text-white font-semibold block">Audit credentials redactions</span>
                <span className="text-gray-500 text-[10px] mt-0.5 block">Scan terminal logs to redact API keys and passwords automatically.</span>
              </div>
              <input type="checkbox" defaultChecked className="rounded bg-zinc-900 border-zinc-800 text-emerald-600 focus:ring-0" />
            </label>
          </div>
        </div>

        {/* Right pane: real-time logs */}
        <div className="lg:col-span-7 bg-zinc-900 border border-zinc-800 rounded-lg p-5 flex flex-col h-full overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4 shrink-0">
            <h2 className="text-sm font-semibold text-white uppercase font-mono tracking-wider flex items-center gap-2">
              <Shield size={16} className="text-emerald-400" /> Active Security Audit Trails
            </h2>
            <button
              onClick={loadAuditLogs}
              className="p-1 bg-zinc-850 hover:bg-zinc-800 border border-zinc-850 rounded text-emerald-400 transition"
              title="Refresh Logs"
            >
              <RefreshCw size={12} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 font-mono">
            {logs.map(log => {
              // server audit entries are {level, category, message, agentId}; older/manual
              // entries may carry {action, userEmail, details} — render either shape
              // (an entry without `action` used to white-screen this whole view)
              const l = log as any;
              const action = String(l.action ?? l.category ?? l.level ?? 'event');
              const who = l.userEmail ?? l.agentId ?? 'system';
              const details = l.details ?? l.message ?? '';
              return (
              <div key={log.id} className="bg-zinc-950 border border-zinc-850 p-4 rounded-lg space-y-2 text-[11px] text-gray-400 leading-relaxed">
                <div className="flex justify-between items-center border-b border-zinc-900 pb-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold border ${
                      action.includes('REJECT') || action.includes('RESET') || action === 'security'
                        ? 'bg-red-500/10 border-red-500/20 text-red-400'
                        : action.includes('APPROVE') || action.includes('SAVE')
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                        : 'bg-zinc-900 border-zinc-800 text-gray-500'
                    }`}>
                      {action.toUpperCase()}
                    </span>
                    <span className="text-zinc-500 font-semibold text-[10px]">User: {who}</span>
                  </div>
                  <span className="text-gray-500 text-[10px]">{new Date(log.timestamp).toLocaleTimeString()}</span>
                </div>

                <p className="text-gray-300 bg-zinc-900/40 p-2 rounded border border-zinc-850/40">
                  {details}
                </p>
              </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
