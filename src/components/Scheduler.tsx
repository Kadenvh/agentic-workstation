import React, { useState, useEffect } from 'react';
import { Clock, Play, AlertTriangle, CheckCircle2, ListCollapse, RefreshCw, Layers } from 'lucide-react';
import { AutomationSchedule } from '../types';

export default function Scheduler() {
  const [schedules, setSchedules] = useState<AutomationSchedule[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  useEffect(() => {
    loadSchedules();
  }, []);

  const loadSchedules = () => {
    fetch('/api/schedules')
      .then(res => res.json())
      .then(data => setSchedules(data))
      .catch(() => {
        // Mock offline schedules if backend is booting
        const offlineMocks = [
          {
            id: 'sched-doc',
            projectId: 'proj-vault',
            agentId: 'agent-claude',
            name: 'Workspace Document Indexer',
            cronExpression: '*/15 * * * *',
            active: true,
            nextRunTime: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
            lastRunTime: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
            history: [
              { id: '1', timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString(), status: 'success', logs: 'Scraped wiki pages successfully. Updated 2 files.' }
            ]
          },
          {
            id: 'sched-lint',
            projectId: 'proj-vault',
            agentId: 'agent-codex',
            name: 'Automatic Code Lint Validator',
            cronExpression: '0 * * * *',
            active: true,
            nextRunTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
            lastRunTime: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
            history: [
              { id: '1', timestamp: new Date(Date.now() - 40 * 60 * 1000).toISOString(), status: 'success', logs: 'Workspace code checked. Total errors: 0.' }
            ]
          }
        ];
        setSchedules(offlineMocks);
      });
  };

  const handleTrigger = async (id: string) => {
    setLoadingId(id);
    fetch(`/api/schedules/${id}/trigger`, { method: 'POST' })
      .then(res => res.json())
      .then(() => {
        alert('Automation run dispatched to worker container.');
        loadSchedules();
        setLoadingId(null);
      })
      .catch(() => {
        alert('Offline Simulation: Triggered scheduler pipeline.');
        setLoadingId(null);
      });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">HERMES Automation Scheduler</h1>
          <p className="text-gray-400 text-sm mt-1">
            Configure background automations, recurring lint validations, documentation web-scrapers, or code syncer agents.
          </p>
        </div>
        <button
          onClick={loadSchedules}
          className="mt-4 sm:mt-0 p-2 bg-zinc-800 hover:bg-zinc-750 border border-zinc-700 text-zinc-300 rounded font-bold text-xs flex items-center gap-2 font-mono"
        >
          <RefreshCw size={14} /> REFRESH TRIGGER QUEUE
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
        {/* Left list: automation catalog */}
        <div className="lg:col-span-5 bg-zinc-900 border border-zinc-800 rounded-lg p-5 space-y-4 overflow-y-auto h-full">
          <span className="text-[9px] uppercase font-mono text-gray-500 block font-bold">Automation Schedules</span>

          <div className="space-y-4">
            {schedules.map(sc => (
              <div key={sc.id} className="bg-zinc-950 border border-zinc-850 p-4 rounded-lg space-y-3 font-mono">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs text-white font-semibold block">{sc.name}</span>
                    <span className="text-[10px] text-purple-400 font-bold block mt-0.5">CRON: {sc.cronExpression}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-semibold border ${
                    sc.active ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-zinc-900 border-zinc-800 text-gray-500'
                  }`}>
                    {sc.active ? 'ACTIVE' : 'DISABLED'}
                  </span>
                </div>

                <div className="text-[11px] text-gray-400 space-y-1.5 bg-zinc-900/50 p-3 rounded border border-zinc-850/60">
                  <div className="flex justify-between">
                    <span>Last Fired:</span>
                    <span className="text-gray-300">{sc.lastRunTime ? new Date(sc.lastRunTime).toLocaleTimeString() : 'Never'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Next Fire:</span>
                    <span className="text-emerald-400 font-bold">{new Date(sc.nextRunTime).toLocaleTimeString()}</span>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => handleTrigger(sc.id)}
                    disabled={loadingId === sc.id}
                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 text-white font-bold text-[10px] rounded flex items-center gap-1 transition"
                  >
                    <Play size={10} /> FORCE IMMEDIATE RUN
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right list: execution logs history */}
        <div className="lg:col-span-7 bg-zinc-900 border border-zinc-800 rounded-lg p-5 flex flex-col h-full overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4 shrink-0">
            <h2 className="text-sm font-semibold text-white uppercase font-mono tracking-wider flex items-center gap-2">
              <Layers size={16} /> Automation Run History
            </h2>
            <span className="text-xs text-gray-500 font-mono">HERMES_SCHEDULER SERVICE</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {schedules.flatMap(sc => sc.history || []).map((hist, index) => (
              <div key={index} className="bg-zinc-950 border border-zinc-850 p-4 rounded-lg space-y-2.5 font-mono">
                <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-white font-semibold">Cron Job Execution</span>
                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold border ${
                      hist.status === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'
                    }`}>
                      {hist.status.toUpperCase()}
                    </span>
                  </div>
                  <span className="text-[10px] text-gray-500">{new Date(hist.timestamp).toLocaleTimeString()}</span>
                </div>

                <p className="text-gray-300 text-xs leading-relaxed bg-zinc-900 p-2.5 rounded border border-zinc-850/50">
                  {hist.logs}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
