import { useState, useEffect } from 'react';
import { Bot, Play, Server, Layers, Clock, AlertTriangle, CheckCircle, Activity, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { ContainerService, SystemMetrics } from '../types';

interface DashboardProps {
  onNavigate: (tab: string) => void;
  metrics: SystemMetrics | null;
  services: ContainerService[];
}

export default function Dashboard({ onNavigate, metrics, services }: DashboardProps) {
  const [tasksCount, setTasksCount] = useState({ pending: 0, running: 0, completed: 0, awaiting: 0 });

  useEffect(() => {
    fetch('/api/tasks')
      .then(res => res.json())
      .then(data => {
        const counts = { pending: 0, running: 0, completed: 0, awaiting: 0 };
        data.forEach((t: any) => {
          if (t.status === 'pending') counts.pending++;
          else if (t.status === 'running') counts.running++;
          else if (t.status === 'completed') counts.completed++;
          else if (t.status === 'awaiting-approval') counts.awaiting++;
        });
        setTasksCount(counts);
      })
      .catch(() => {});
  }, []);

  const totalServices = services.length;
  const activeServices = services.filter(s => s.status === 'running').length;

  // Render SVG Sparkline
  const renderSparkline = (points: number[], stroke: string, fill: string) => {
    if (!points || points.length === 0) return null;
    const max = Math.max(...points, 1);
    const width = 240;
    const height = 50;
    const padding = 2;
    const step = width / (points.length - 1);
    const coordinates = points.map((p, i) => {
      const x = i * step;
      const y = height - ((p / max) * (height - padding * 2) + padding);
      return `${x},${y}`;
    });
    const pathData = `M ${coordinates.join(' L ')}`;
    const areaData = `${pathData} L ${width},${height} L 0,${height} Z`;

    return (
      <svg className="w-full h-12" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <path d={areaData} fill={fill} opacity="0.15" />
        <path d={pathData} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  };

  return (
    <div className="space-y-6">
      {/* Workstation Welcome & System Health Summary */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white font-sans">System Dashboard</h1>
          <p className="text-gray-400 text-sm mt-1">
            Real-time status of isolated agent runtimes, container nodes, and task workloads.
          </p>
        </div>
        <div className="flex items-center gap-3 mt-4 md:mt-0">
          <span className="flex h-3 w-3 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
          </span>
          <span className="text-xs text-gray-400 font-mono">WORKSPACE STATE: REPRODUCIBLE</span>
        </div>
      </div>

      {/* Grid: Big Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-lg flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-400 uppercase font-mono tracking-wider">Active Services</span>
            <div className="text-2xl font-semibold text-white mt-1">
              {activeServices} <span className="text-gray-600 text-sm">/ {totalServices}</span>
            </div>
            <div className="text-xs text-emerald-400 mt-1 flex items-center gap-1">
              <CheckCircle size={12} /> {Math.round((activeServices / totalServices) * 100)}% healthy containers
            </div>
          </div>
          <div className="p-3 bg-zinc-800 rounded-lg text-emerald-400">
            <Server size={20} />
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-lg flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-400 uppercase font-mono tracking-wider">Awaiting Approval</span>
            <div className="text-2xl font-semibold text-amber-400 mt-1">
              {tasksCount.awaiting}
            </div>
            <button 
              onClick={() => onNavigate('approvals')}
              className="text-xs text-amber-300 underline hover:text-amber-200 mt-1 block"
            >
              Review staged diffs
            </button>
          </div>
          <div className="p-3 bg-zinc-800 rounded-lg text-amber-400">
            <AlertTriangle size={20} />
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-lg flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-400 uppercase font-mono tracking-wider">Running Tasks</span>
            <div className="text-2xl font-semibold text-sky-400 mt-1">
              {tasksCount.running}
            </div>
            <div className="text-xs text-gray-400 mt-1">
              Queue depth: {metrics?.queueDepth || 0} tasks
            </div>
          </div>
          <div className="p-3 bg-zinc-800 rounded-lg text-sky-400">
            <Bot size={20} />
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-lg flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-400 uppercase font-mono tracking-wider">Active Agents</span>
            <div className="text-2xl font-semibold text-purple-400 mt-1">
              {metrics?.activeAgents || 3}
            </div>
            <div className="text-xs text-gray-400 mt-1">
              A2A Handshakes: Active
            </div>
          </div>
          <div className="p-3 bg-zinc-800 rounded-lg text-purple-400">
            <Layers size={20} />
          </div>
        </div>
      </div>

      {/* Grid: Waveforms & Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-lg space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white uppercase font-mono tracking-wider flex items-center gap-2">
              <Activity size={16} className="text-emerald-400" /> Container Resource Waves
            </h2>
            <span className="text-xs text-gray-500 font-mono">POLLING RATE: 10S</span>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-400">Host CPU Workload</span>
                <span className="text-emerald-400 font-mono font-medium">
                  {metrics ? `${metrics.cpuUsage[metrics.cpuUsage.length - 1]}%` : '12%'}
                </span>
              </div>
              <div className="border border-zinc-800 rounded p-1.5 bg-zinc-950">
                {metrics ? renderSparkline(metrics.cpuUsage, '#10b981', '#10b981') : <div className="h-12 bg-zinc-850 animate-pulse" />}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-400">Host Memory Allotment</span>
                <span className="text-purple-400 font-mono font-medium">
                  {metrics ? `${metrics.memoryUsage[metrics.memoryUsage.length - 1]}%` : '42%'}
                </span>
              </div>
              <div className="border border-zinc-800 rounded p-1.5 bg-zinc-950">
                {metrics ? renderSparkline(metrics.memoryUsage, '#a855f7', '#a855f7') : <div className="h-12 bg-zinc-850 animate-pulse" />}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-lg space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white uppercase font-mono tracking-wider flex items-center gap-2">
              <Server size={16} className="text-sky-400" /> Docker Net IO Waveforms
            </h2>
            <span className="text-xs text-gray-500 font-mono">VIRTUAL ETHERNET</span>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-400 flex items-center gap-1"><ArrowUpRight size={12} className="text-sky-400" /> Network TX (Transmitted)</span>
                <span className="text-sky-400 font-mono font-medium">
                  {metrics ? `${metrics.networkIn[metrics.networkIn.length - 1]} KB/s` : '184 KB/s'}
                </span>
              </div>
              <div className="border border-zinc-800 rounded p-1.5 bg-zinc-950">
                {metrics ? renderSparkline(metrics.networkIn, '#38bdf8', '#38bdf8') : <div className="h-12 bg-zinc-850 animate-pulse" />}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-400 flex items-center gap-1"><ArrowDownRight size={12} className="text-pink-400" /> Network RX (Received)</span>
                <span className="text-pink-400 font-mono font-medium">
                  {metrics ? `${metrics.networkOut[metrics.networkOut.length - 1]} KB/s` : '102 KB/s'}
                </span>
              </div>
              <div className="border border-zinc-800 rounded p-1.5 bg-zinc-950">
                {metrics ? renderSparkline(metrics.networkOut, '#f472b6', '#f472b6') : <div className="h-12 bg-zinc-850 animate-pulse" />}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Active Workstation Services List */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4">
          <h2 className="font-semibold text-sm text-white uppercase font-mono tracking-wider flex items-center gap-2">
            <Layers size={16} /> Stack Containers status
          </h2>
          <button 
            onClick={() => onNavigate('services')}
            className="text-xs text-gray-400 hover:text-white"
          >
            Manage Containers →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono text-gray-300">
            <thead>
              <tr className="text-gray-500 uppercase text-[10px] tracking-wider border-b border-zinc-800 pb-2">
                <th className="pb-3">Container Name</th>
                <th className="pb-3">Image Registry</th>
                <th className="pb-3">Inbound Ports</th>
                <th className="pb-3">Volume Mounts</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {services.slice(0, 5).map(svc => (
                <tr key={svc.id} className="hover:bg-zinc-800/30">
                  <td className="py-3 font-semibold text-white">{svc.name}</td>
                  <td className="py-3 text-gray-400">{svc.image}</td>
                  <td className="py-3 text-gray-400">{svc.ports.join(', ') || 'Internal Only'}</td>
                  <td className="py-3 text-gray-500 text-[11px]">{svc.volumes.join(', ')}</td>
                  <td className="py-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                      svc.status === 'running' 
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
                        : 'bg-zinc-850 border-zinc-700 text-gray-500'
                    }`}>
                      {svc.status.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
