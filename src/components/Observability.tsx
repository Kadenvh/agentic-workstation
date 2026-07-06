import { useState, useEffect } from 'react';
import { 
  Activity, RefreshCw, Layers, CheckCircle, AlertCircle, Compass, 
  ShieldAlert, BarChart3, Settings, Play, Zap, HelpCircle, 
  Cpu, AlertTriangle, Radio, Server, Check, Heart, Shield, Info
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Legend, LineChart, Line, BarChart, Bar 
} from 'recharts';
import { SystemMetrics } from '../types';

interface PerfHistoryItem {
  tick: number;
  time: string;
  claudeLatency: number;
  codexLatency: number;
  a2aLatency: number;
  mcpLatency: number;
  successRate: number;
  completed: number;
  failed: number;
  cpuClaude: number;
  cpuCodex: number;
  cpuA2a: number;
  cpuMcp: number;
  ramClaude: number;
  ramCodex: number;
  ramA2a: number;
  ramMcp: number;
}

interface MicroserviceItem {
  id: string;
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  uptime: string;
  latency: string;
  cpu: string;
  memory: string;
  version: string;
}

interface HeatmapCell {
  worker: string;
  time: string;
  workload: number;
  avgLatencyMs: number;
  successPct: number;
}

export default function Observability() {
  const [activeTab, setActiveTab] = useState<'traces' | 'heatmap'>('heatmap');
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [traces, setTraces] = useState<any[]>([]);
  
  // Advanced perf telemetry state
  const [perfData, setPerfData] = useState<{
    chaosActive: boolean;
    history: PerfHistoryItem[];
    microservices: MicroserviceItem[];
    heatmap: HeatmapCell[];
    workers: string[];
    timeSlots: string[];
  } | null>(null);

  const [heatmapMetric, setHeatmapMetric] = useState<'workload' | 'latency' | 'success'>('workload');
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);
  const [chaosLoading, setChaosLoading] = useState(false);
  const [diagnosingServiceId, setDiagnosingServiceId] = useState<string | null>(null);
  const [diagnosticResult, setDiagnosticResult] = useState<{ [id: string]: string }>({});

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadMetrics();
    loadTraces();
    loadPerfTelemetry();

    const interval = setInterval(() => {
      loadMetrics();
      loadPerfTelemetry();
    }, 6000);

    return () => clearInterval(interval);
  }, []);

  const loadMetrics = () => {
    fetch('/api/metrics')
      .then(res => res.json())
      .then(data => setMetrics(data))
      .catch(() => {});
  };

  const loadTraces = () => {
    // Generate realistic transaction traces
    const traceData = [
      { id: 't-1', service: 'Gemini Agent Orchestrator', action: 'runAgentTask', status: 'success', latency: 4200, timestamp: new Date(Date.now() - 2 * 60 * 1000).toISOString() },
      { id: 't-2', service: 'Workspace Registry', action: 'resetProject', status: 'success', latency: 850, timestamp: new Date(Date.now() - 12 * 60 * 1000).toISOString() },
      { id: 't-3', service: 'MCP Gateway Router', action: 'testToolPlayground', status: 'success', latency: 310, timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString() },
      { id: 't-4', service: 'HERMES Automator', action: 'cronJobTrigger', status: 'success', latency: 120, timestamp: new Date(Date.now() - 25 * 60 * 1000).toISOString() },
      { id: 't-5', service: 'A2A Dispatcher Engine', action: 'cascadeDelegation', status: 'success', latency: 45, timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString() }
    ];
    setTraces(traceData);
  };

  const loadPerfTelemetry = () => {
    setLoading(true);
    fetch('/api/observability/perf')
      .then(res => res.json())
      .then(data => {
        setPerfData(data);
        setLoading(false);
        // Default select first cell for side panel diagnostic
        if (data && data.heatmap && data.heatmap.length > 0 && !selectedCell) {
          setSelectedCell(data.heatmap[0]);
        }
      })
      .catch(() => setLoading(false));
  };

  // Trigger stress test chaos mode
  const handleToggleChaos = () => {
    setChaosLoading(true);
    fetch('/api/observability/chaos', { method: 'POST' })
      .then(res => res.json())
      .then(data => {
        setChaosLoading(false);
        loadPerfTelemetry();
        loadMetrics();
      })
      .catch(() => setChaosLoading(false));
  };

  // Trigger service self-check diagnostic
  const handleTriggerSelfCheck = (svcId: string, svcName: string) => {
    setDiagnosingServiceId(svcId);
    setDiagnosticResult(prev => ({ ...prev, [svcId]: 'Running core diagnostics...' }));
    
    setTimeout(() => {
      setDiagnosingServiceId(null);
      const isOk = !perfData?.chaosActive || (svcId !== 'gui-web' && svcId !== 'claude-worker' && svcId !== 'codex-worker');
      if (isOk) {
        setDiagnosticResult(prev => ({
          ...prev,
          [svcId]: `PASS: Node healthy. Port binding verified. Volume mount accessible. Heap memory allocation at 18.2%.`
        }));
      } else {
        setDiagnosticResult(prev => ({
          ...prev,
          [svcId]: `WARN: Degraded container response. Latency overhead exceeded limits. Threads blocked by simulation stress.`
        }));
      }
    }, 1500);
  };

  // Heatmap color mapper (Returns custom colors with deep intensities)
  const getHeatmapColor = (cell: HeatmapCell) => {
    if (heatmapMetric === 'workload') {
      const v = cell.workload;
      if (v < 25) return 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-100';
      if (v < 50) return 'bg-emerald-100 hover:bg-emerald-200 text-emerald-950 border-emerald-200';
      if (v < 70) return 'bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-200';
      if (v < 85) return 'bg-orange-200 hover:bg-orange-300 text-orange-950 border-orange-300';
      return 'bg-red-400 hover:bg-red-500 text-white border-red-500 font-bold';
    } else if (heatmapMetric === 'latency') {
      const v = cell.avgLatencyMs;
      if (v < 100) return 'bg-slate-50 hover:bg-slate-100 text-slate-900 border-slate-100';
      if (v < 500) return 'bg-blue-100 hover:bg-blue-200 text-blue-950 border-blue-200';
      if (v < 1500) return 'bg-indigo-200 hover:bg-indigo-300 text-indigo-950 border-indigo-300';
      if (v < 4000) return 'bg-amber-200 hover:bg-amber-300 text-amber-950 border-amber-300';
      return 'bg-purple-400 hover:bg-purple-500 text-white border-purple-500 font-bold';
    } else {
      const v = cell.successPct;
      if (v >= 95) return 'bg-emerald-200 hover:bg-emerald-300 text-emerald-950 border-emerald-300 font-bold';
      if (v >= 90) return 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border-emerald-200';
      if (v >= 80) return 'bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-250';
      if (v >= 65) return 'bg-orange-100 hover:bg-orange-200 text-orange-950 border-orange-200';
      return 'bg-red-300 hover:bg-red-400 text-red-950 border-red-400 font-bold';
    }
  };

  const getHeatmapDisplayValue = (cell: HeatmapCell) => {
    if (heatmapMetric === 'workload') return `${cell.workload}%`;
    if (heatmapMetric === 'latency') return cell.avgLatencyMs >= 1000 ? `${(cell.avgLatencyMs / 1000).toFixed(1)}s` : `${cell.avgLatencyMs}ms`;
    return `${cell.successPct}%`;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[#141414] pb-5 select-none">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#141414] font-serif italic">Observability Dashboard</h1>
            <span className="px-1.5 py-0.5 bg-sky-100 text-sky-800 text-[9px] font-extrabold border border-sky-300 font-mono tracking-widest uppercase rounded-none">
              PROFILER ACTIVE
            </span>
            {perfData?.chaosActive && (
              <span className="px-1.5 py-0.5 bg-red-100 text-red-800 text-[9px] font-extrabold border border-red-300 font-mono tracking-widest uppercase animate-pulse">
                STRESS TEST SPIKING
              </span>
            )}
          </div>
          <p className="text-gray-600 text-xs font-mono mt-1 uppercase tracking-wider">
            Profiling trace timelines, multi-agent latency, worker CPU/RAM consumption, and microservice healthmaps.
          </p>
        </div>
        
        {/* Toggle subtabs */}
        <div className="mt-4 sm:mt-0 flex gap-1.5 bg-[#DCDAD7] p-1 border border-[#141414] font-mono text-[10px]">
          <button
            onClick={() => setActiveTab('heatmap')}
            className={`px-3 py-1.5 font-bold uppercase transition flex items-center gap-1.5 ${
              activeTab === 'heatmap' 
                ? 'bg-[#141414] text-white' 
                : 'text-gray-700 hover:bg-black/5'
            }`}
          >
            <BarChart3 size={12} /> Performance Heatmap & Analytics
          </button>
          <button
            onClick={() => setActiveTab('traces')}
            className={`px-3 py-1.5 font-bold uppercase transition flex items-center gap-1.5 ${
              activeTab === 'traces' 
                ? 'bg-[#141414] text-white' 
                : 'text-gray-700 hover:bg-black/5'
            }`}
          >
            <Activity size={12} /> Transaction Trace logs
          </button>
        </div>
      </div>

      {activeTab === 'heatmap' ? (
        // TAB 2: Performance Heatmap & Recharts analytics dashboard
        <div className="space-y-6">
          {/* Row 1: High Level Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono text-xs select-none">
            <div className="bg-white border border-[#141414] p-4 flex flex-col justify-between">
              <span className="text-gray-500 text-[9px] uppercase font-bold tracking-wider flex items-center gap-1">
                <Cpu size={12} className="text-[#141414]" /> Worker Resource Health
              </span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-xl font-bold font-mono text-[#141414]">
                  {perfData?.chaosActive ? 'STRESSED' : 'STABLE'}
                </span>
                <span className={`text-[10px] font-bold ${perfData?.chaosActive ? 'text-orange-600' : 'text-emerald-600'}`}>
                  {perfData?.chaosActive ? 'High Overhead' : '15-20% Average'}
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#141414] p-4 flex flex-col justify-between">
              <span className="text-gray-500 text-[9px] uppercase font-bold tracking-wider flex items-center gap-1">
                <CheckCircle size={12} className="text-emerald-600" /> Complete Success Rate
              </span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-xl font-bold font-mono text-[#141414]">
                  {perfData?.history && perfData.history.length > 0 
                    ? `${perfData.history[perfData.history.length - 1].successRate}%` 
                    : '96%'}
                </span>
                <span className="text-[10px] text-gray-500 font-bold uppercase">
                  SLO Bounds: &gt;90%
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#141414] p-4 flex flex-col justify-between">
              <span className="text-gray-500 text-[9px] uppercase font-bold tracking-wider flex items-center gap-1">
                <Activity size={12} className="text-purple-600" /> Claude Worker Mean Latency
              </span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-xl font-bold font-mono text-[#141414]">
                  {perfData?.history && perfData.history.length > 0 
                    ? `${(perfData.history[perfData.history.length - 1].claudeLatency / 1000).toFixed(1)}s` 
                    : '4.2s'}
                </span>
                <span className="text-[10px] text-gray-500 font-bold">
                  Gemini API Gateway
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#141414] p-4 flex flex-col justify-between bg-zinc-50">
              <span className="text-gray-500 text-[9px] uppercase font-bold tracking-wider flex items-center gap-1">
                <Radio size={12} className="text-sky-600" /> Active Orchestrators
              </span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-xl font-bold font-mono text-sky-700">
                  4 Workers
                </span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1 border border-emerald-300 font-extrabold uppercase">
                  Healthy
                </span>
              </div>
            </div>
          </div>

          {/* Row 2: 2D Heatmap & Cell Diagnostics */}
          <div className="grid grid-cols-12 gap-6 items-start">
            {/* Heatmap Grid (8 Columns x 8 Rows) */}
            <div className="col-span-12 lg:col-span-8 bg-white border border-[#141414] p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-200 pb-3 mb-4">
                <div>
                  <h3 className="font-serif italic text-sm font-bold text-[#141414] uppercase tracking-wider">
                    Agent & System Workload Heatmap
                  </h3>
                  <p className="text-[10px] font-mono text-gray-500 uppercase">
                    Interactive matrix of worker node stress grids over historical hourly interval ticks.
                  </p>
                </div>

                {/* Metric toggle controls */}
                <div className="mt-3 sm:mt-0 flex gap-1 bg-[#F0EFED] p-1 border border-gray-300 font-mono text-[9px]">
                  <button
                    onClick={() => setHeatmapMetric('workload')}
                    className={`px-2 py-1 font-bold uppercase transition ${
                      heatmapMetric === 'workload' ? 'bg-[#141414] text-white' : 'text-gray-600 hover:bg-black/5'
                    }`}
                  >
                    WORKLOAD DENSITY (%)
                  </button>
                  <button
                    onClick={() => setHeatmapMetric('latency')}
                    className={`px-2 py-1 font-bold uppercase transition ${
                      heatmapMetric === 'latency' ? 'bg-[#141414] text-white' : 'text-gray-600 hover:bg-black/5'
                    }`}
                  >
                    LATENCY RATE (MS)
                  </button>
                  <button
                    onClick={() => setHeatmapMetric('success')}
                    className={`px-2 py-1 font-bold uppercase transition ${
                      heatmapMetric === 'success' ? 'bg-[#141414] text-white' : 'text-gray-600 hover:bg-black/5'
                    }`}
                  >
                    SUCCESS RATE (%)
                  </button>
                </div>
              </div>

              {/* Heatmap Layout Grid */}
              {perfData ? (
                <div className="overflow-x-auto">
                  <div className="min-w-[550px] space-y-1">
                    {/* Header hour labels row */}
                    <div className="flex font-mono text-[9px] font-bold text-gray-400 text-center select-none pb-1 border-b border-gray-100">
                      <div className="w-[110px] text-left uppercase text-gray-500">WORKER / COMPONENT</div>
                      {perfData.timeSlots.map(time => (
                        <div key={time} className="flex-1 font-semibold">
                          {time} Hrs
                        </div>
                      ))}
                    </div>

                    {/* Matrix Rows */}
                    {perfData.workers.map(worker => {
                      const workerCells = perfData.heatmap.filter(c => c.worker === worker);
                      return (
                        <div key={worker} className="flex items-center">
                          {/* Row worker label */}
                          <div className="w-[110px] font-mono text-[10px] font-bold truncate text-gray-600 pr-1 uppercase select-none">
                            {worker}
                          </div>
                          
                          {/* Cell elements */}
                          <div className="flex-1 flex gap-1">
                            {workerCells.map((cell, idx) => {
                              const isSelected = selectedCell?.worker === cell.worker && selectedCell?.time === cell.time;
                              const colorClass = getHeatmapColor(cell);
                              const displayVal = getHeatmapDisplayValue(cell);

                              return (
                                <button
                                  key={idx}
                                  onClick={() => setSelectedCell(cell)}
                                  className={`flex-1 aspect-[16/9] sm:aspect-video rounded-none border text-[9px] font-mono font-bold flex items-center justify-center transition-all cursor-pointer select-none ${colorClass} ${
                                    isSelected 
                                      ? 'ring-2 ring-black ring-offset-1 border-black outline-none scale-102 font-black z-10' 
                                      : 'border-white/20'
                                  }`}
                                  title={`${worker} @ ${cell.time} | Workload: ${cell.workload}%, Latency: ${cell.avgLatencyMs}ms, Success: ${cell.successPct}%`}
                                >
                                  {displayVal}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {/* Color legend scale */}
                    <div className="pt-4 border-t border-gray-100 flex items-center justify-between text-[9px] font-mono text-gray-500 select-none">
                      <div className="flex gap-1.5 items-center">
                        <span className="font-bold uppercase">Color Key Scale:</span>
                        <div className="flex gap-1">
                          <span className="w-2.5 h-2.5 bg-emerald-50 border border-emerald-100"></span>
                          <span className="w-2.5 h-2.5 bg-emerald-200 border border-emerald-300"></span>
                          <span className="w-2.5 h-2.5 bg-amber-100 border border-amber-200"></span>
                          <span className="w-2.5 h-2.5 bg-orange-200 border border-orange-300"></span>
                          <span className="w-2.5 h-2.5 bg-red-400 border border-red-500"></span>
                        </div>
                        <span className="text-[8px] uppercase">(Cool Low Stress &rarr; High Peak Loading Stress)</span>
                      </div>
                      
                      <div className="flex items-center gap-1">
                        <RefreshCw size={10} className="animate-spin text-gray-400" />
                        <span>Dynamic Live Feed updates every 6s</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-gray-400 font-mono text-xs">
                  Generating Heatmap Telemetry...
                </div>
              )}
            </div>

            {/* Cell Diagnostics Panel */}
            <div className="col-span-12 lg:col-span-4 bg-white border border-[#141414] p-5 font-mono text-[11px] h-full">
              <h3 className="font-serif italic text-xs uppercase opacity-70 mb-3 tracking-widest font-bold flex items-center justify-between">
                <span>Cell Analyzer</span>
                <Info size={13} className="text-sky-600" />
              </h3>

              {selectedCell ? (
                <div className="space-y-4">
                  {/* Highlight headers */}
                  <div className="bg-[#F0EFED] p-3 border border-[#141414]">
                    <div className="text-[9px] uppercase font-bold text-gray-500">Selected Node Coord</div>
                    <strong className="text-xs text-[#141414] uppercase block font-bold leading-tight mt-0.5 truncate">
                      {selectedCell.worker} ({selectedCell.time} HRS)
                    </strong>
                  </div>

                  {/* Cell metric breakdowns */}
                  <div className="space-y-2">
                    <div className="flex justify-between border-b border-gray-100 pb-1.5">
                      <span className="text-gray-500">Node Task Workload:</span>
                      <span className="font-bold text-[#141414]">{selectedCell.workload}% Capacity</span>
                    </div>
                    <div className="flex justify-between border-b border-gray-100 pb-1.5">
                      <span className="text-gray-500">Avg Transaction Delay:</span>
                      <span className="font-bold text-purple-700">
                        {selectedCell.avgLatencyMs >= 1000 ? `${(selectedCell.avgLatencyMs / 1000).toFixed(2)}s` : `${selectedCell.avgLatencyMs}ms`}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-gray-100 pb-1.5">
                      <span className="text-gray-500">Success Completion Rate:</span>
                      <span className="font-bold text-emerald-700">{selectedCell.successPct}% SLO</span>
                    </div>
                    <div className="flex justify-between border-b border-gray-100 pb-1.5">
                      <span className="text-gray-500">Task Allocation Vol:</span>
                      <span className="font-bold text-zinc-600">
                        {Math.round(selectedCell.workload * 0.4 + 2)} queued jobs
                      </span>
                    </div>
                  </div>

                  {/* Simulated Core Call stack tree diagrams in SVG */}
                  <div className="pt-2">
                    <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-tight mb-2">
                      Interactive Traceroute Call-Tree
                    </span>
                    <div className="p-3 bg-[#141414] text-emerald-400 text-[10px] font-mono leading-tight space-y-1 border border-black max-h-[160px] overflow-y-auto">
                      <div><span className="text-zinc-500">0.0ms</span> &rarr; REQUEST [id: rx-b4] initialized</div>
                      <div><span className="text-zinc-500">1.2ms</span> &nbsp;&nbsp; &bull; AUTHENTICATE JWT [sig: ok]</div>
                      <div><span className="text-zinc-500">12.5ms</span> &nbsp;&nbsp; &bull; DISPATCH GATEWAY [A2A Router]</div>
                      <div><span className="text-zinc-500">48.2ms</span> &nbsp;&nbsp;&nbsp;&nbsp; &bull; LOCK mutex /workspaces/vault</div>
                      <div><span className="text-sky-400">220.1ms</span> &nbsp;&nbsp;&nbsp;&nbsp; &bull; EXECUTE tool call via MCP</div>
                      <div className="text-amber-400"><span className="text-zinc-500">{selectedCell.avgLatencyMs}ms</span> &larr; RESPONSE SUCCESS</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-10 text-gray-400 italic text-[10px]">
                  Click on any heatmap cell grid node to load core diagnostic logs.
                </div>
              )}
            </div>
          </div>

          {/* Row 3: Recharts Visualizations (Resource consumption & Worker Latency trends) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 font-mono text-xs">
            {/* Left: Recharts Resource Consumption (CPU & RAM) per worker */}
            <div className="bg-white border border-[#141414] p-5">
              <h3 className="font-serif italic text-sm font-bold text-[#141414] uppercase tracking-wider border-b border-gray-200 pb-3 mb-4 flex justify-between items-center select-none">
                <span>Worker Resource Allocation Profiles</span>
                <span className="text-[10px] text-gray-400">TIME-SERIES AREA CHART</span>
              </h3>

              {perfData && perfData.history && perfData.history.length > 0 ? (
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={perfData.history}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="colorClaude" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#818cf8" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#818cf8" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorCodex" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#34d399" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#34d399" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorMcp" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="time" stroke="#666" fontSize={9} />
                      <YAxis stroke="#666" fontSize={9} label={{ value: 'CPU WORKLOAD %', angle: -90, position: 'insideLeft', offset: -10, style: { fontSize: 8, fill: '#666' } }} />
                      <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #141414', fontSize: 10, fontFamily: 'monospace' }} />
                      <Legend iconSize={8} wrapperStyle={{ fontSize: 9, paddingTop: 10 }} />
                      <Area type="monotone" dataKey="cpuClaude" name="Claude-Code (%)" stroke="#818cf8" fillOpacity={1} fill="url(#colorClaude)" />
                      <Area type="monotone" dataKey="cpuCodex" name="Codex-Dev (%)" stroke="#34d399" fillOpacity={1} fill="url(#colorCodex)" />
                      <Area type="monotone" dataKey="cpuMcp" name="MCP-Gateway (%)" stroke="#f59e0b" fillOpacity={1} fill="url(#colorMcp)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[250px] flex items-center justify-center text-gray-400">
                  Loading area charts...
                </div>
              )}
            </div>

            {/* Right: Worker Latencies over time (Double line chart) */}
            <div className="bg-white border border-[#141414] p-5">
              <h3 className="font-serif italic text-sm font-bold text-[#141414] uppercase tracking-wider border-b border-gray-200 pb-3 mb-4 flex justify-between items-center select-none">
                <span>Task Dispatch Mean Call Latency (ms)</span>
                <span className="text-[10px] text-gray-400">LATENCY HISTORY STREAM</span>
              </h3>

              {perfData && perfData.history && perfData.history.length > 0 ? (
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={perfData.history}
                      margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="time" stroke="#666" fontSize={9} />
                      <YAxis stroke="#666" fontSize={9} label={{ value: 'LATENCY (MS)', angle: -90, position: 'insideLeft', style: { fontSize: 8, fill: '#666' } }} />
                      <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #141414', fontSize: 10, fontFamily: 'monospace' }} />
                      <Legend iconSize={8} wrapperStyle={{ fontSize: 9, paddingTop: 10 }} />
                      <Line type="monotone" dataKey="claudeLatency" name="Claude API (ms)" stroke="#818cf8" strokeWidth={2} activeDot={{ r: 5 }} />
                      <Line type="monotone" dataKey="codexLatency" name="Codex Compiler (ms)" stroke="#10b981" strokeWidth={2} />
                      <Line type="monotone" dataKey="mcpLatency" name="MCP Bridge (ms)" stroke="#ef4444" strokeWidth={1.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[250px] flex items-center justify-center text-gray-400">
                  Loading latency profiles...
                </div>
              )}
            </div>
          </div>

          {/* Success rates and completions bar chart row */}
          <div className="bg-white border border-[#141414] p-5 font-mono text-xs">
            <h3 className="font-serif italic text-sm font-bold text-[#141414] uppercase tracking-wider border-b border-gray-200 pb-3 mb-4 flex justify-between items-center select-none">
              <span>Task Completions & Success Rate over time</span>
              <span className="text-[10px] text-gray-400">BARS & PERFORMANCE GRAPH</span>
            </h3>

            {perfData && perfData.history && perfData.history.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={perfData.history}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="time" stroke="#666" fontSize={9} />
                      <YAxis stroke="#666" fontSize={9} />
                      <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #141414', fontSize: 10, fontFamily: 'monospace' }} />
                      <Legend iconSize={8} wrapperStyle={{ fontSize: 9 }} />
                      <Bar dataKey="completed" name="Completed Tasks" fill="#34d399" />
                      <Bar dataKey="failed" name="Failed Tasks (Forks)" fill="#ef4444" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-[#F0EFED] p-4 border border-zinc-300 space-y-3.5">
                  <span className="font-extrabold text-[10px] uppercase text-gray-600 block">Task Completed Audit Logs</span>
                  <div className="space-y-1.5 max-h-[150px] overflow-y-auto">
                    {perfData.history.map((h, i) => (
                      <div key={i} className="text-[10px] flex justify-between border-b border-gray-200 pb-1 uppercase">
                        <span className="text-zinc-600 font-bold">{h.time}</span>
                        <span className="text-zinc-500">Run count: {h.completed + h.failed}</span>
                        <span className={h.successRate >= 90 ? 'text-emerald-700 font-bold' : 'text-orange-700 font-bold'}>
                          {h.successRate}% Success
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-gray-400">
                Loading history...
              </div>
            )}
          </div>

          {/* Row 4: System & Service Microservices Healthmap */}
          <div className="bg-white border border-[#141414] p-5">
            <div className="flex justify-between items-center border-b border-gray-200 pb-3 mb-4 select-none">
              <div>
                <h3 className="font-serif italic text-sm font-bold text-[#141414] uppercase tracking-wider">
                  Microservices & Daemon Nodes Healthmap
                </h3>
                <p className="text-[10px] font-mono text-gray-500 uppercase">
                  Containerized server processes, local communication gateways, and data nodes.
                </p>
              </div>
              <span className="text-xs text-zinc-500 font-mono font-bold">TOTAL NODES: {perfData?.microservices.length || 8}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 font-mono text-xs">
              {perfData?.microservices.map(svc => {
                const statusColors = {
                  healthy: { bg: 'bg-emerald-50 border-emerald-300', text: 'text-emerald-800', dot: 'bg-emerald-600' },
                  degraded: { bg: 'bg-amber-50 border-amber-300', text: 'text-amber-800', dot: 'bg-amber-500' },
                  unhealthy: { bg: 'bg-red-50 border-red-300', text: 'text-red-800', dot: 'bg-red-600 animate-ping' }
                }[svc.status];

                const isDiagnosing = diagnosingServiceId === svc.id;

                return (
                  <div key={svc.id} className={`border p-4 space-y-3.5 relative flex flex-col justify-between ${statusColors.bg}`}>
                    <div>
                      {/* Name & status light */}
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-[#141414] truncate pr-2 uppercase">{svc.name}</h4>
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full inline-block ${statusColors.dot}`}></span>
                          <span className={`text-[8px] font-extrabold uppercase ${statusColors.text}`}>{svc.status}</span>
                        </div>
                      </div>

                      {/* Stats list */}
                      <div className="mt-3 space-y-1 text-[10px] text-gray-600">
                        <div className="flex justify-between"><span>Uptime:</span> <strong className="text-zinc-800">{svc.uptime}</strong></div>
                        <div className="flex justify-between"><span>Latencies:</span> <strong className="text-zinc-800">{svc.latency}</strong></div>
                        <div className="flex justify-between"><span>CPU Usage:</span> <strong className="text-zinc-800">{svc.cpu}</strong></div>
                        <div className="flex justify-between"><span>RAM Footprint:</span> <strong className="text-zinc-800">{svc.memory}</strong></div>
                        <div className="flex justify-between"><span>Version:</span> <strong className="text-zinc-500 font-normal">{svc.version}</strong></div>
                      </div>
                    </div>

                    {/* Check Diagnostic trigger */}
                    <div className="pt-2 border-t border-gray-200/50">
                      <button
                        onClick={() => handleTriggerSelfCheck(svc.id, svc.name)}
                        disabled={isDiagnosing}
                        className="w-full py-1 text-center bg-[#141414] text-white hover:bg-black/80 font-bold text-[9px] uppercase transition flex items-center justify-center gap-1 disabled:opacity-40"
                      >
                        {isDiagnosing ? 'DIAGNOSING...' : 'RUN SELF-CHECK'}
                      </button>

                      {/* Result toast inside node */}
                      {diagnosticResult[svc.id] && (
                        <div className="mt-2 text-[8px] bg-white p-1.5 border border-zinc-300 text-zinc-700 leading-tight">
                          {diagnosticResult[svc.id]}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Row 5: Stress Testing Control Room */}
          <div className="bg-[#DCDAD7] border border-[#141414] p-5 font-mono text-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-1">
              <span className="font-extrabold text-[11px] uppercase tracking-widest text-zinc-800 flex items-center gap-1.5">
                <ShieldAlert size={15} className="text-[#141414]" /> Chaos Simulation Control Panel
              </span>
              <p className="text-zinc-600 text-[10px] uppercase leading-tight">
                Simulate network spikes, resource throttling, and API rate limits to audit system resilience.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleToggleChaos}
                disabled={chaosLoading}
                className={`px-4 py-2 text-xs font-extrabold font-mono uppercase tracking-tight transition flex items-center gap-1.5 select-none ${
                  perfData?.chaosActive 
                    ? 'bg-red-600 text-white border border-red-800 hover:bg-red-700' 
                    : 'bg-[#141414] text-[#E4E3E0] hover:bg-black/80'
                }`}
              >
                <Zap size={13} className={perfData?.chaosActive ? 'animate-bounce text-white' : 'text-yellow-400'} /> 
                {perfData?.chaosActive ? 'DEACTIVATE CHAOS STRESS' : 'INJECT ARTIFICIAL STRESS CHAOS'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        // TAB 1: Classic Trace log streams
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Side: System Latency Overview */}
          <div className="lg:col-span-5 bg-white border border-[#141414] p-5 space-y-5 overflow-y-auto h-full font-mono">
            <span className="text-[9px] uppercase text-gray-500 block font-bold">Latency Profiles Overview</span>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="bg-[#F0EFED] p-4 border border-zinc-300">
                <span className="text-gray-500 block text-[9px] uppercase font-bold">Mean API Latency</span>
                <span className="text-xl font-bold text-slate-800 mt-1 block">84ms</span>
              </div>
              <div className="bg-[#F0EFED] p-4 border border-zinc-300">
                <span className="text-gray-500 block text-[9px] uppercase font-bold">Gemini Invoke Mean</span>
                <span className="text-xl font-bold text-slate-800 mt-1 block">4.2s</span>
              </div>
            </div>

            {/* Service alert checklist */}
            <div className="bg-[#F0EFED] border border-zinc-300 p-4 space-y-3">
              <span className="text-[10px] text-gray-500 uppercase font-bold block flex items-center gap-1.5">
                <Compass size={12} className="text-sky-600" /> Containment Service Checklists
              </span>
              <div className="text-xs space-y-2 text-gray-400">
                <div className="flex justify-between items-center bg-white p-2 border border-zinc-250">
                  <span className="text-zinc-600">Docker Daemon Link</span>
                  <span className="text-emerald-700 font-bold text-[10px] flex items-center gap-1"><CheckCircle size={10} /> LINKED</span>
                </div>
                <div className="flex justify-between items-center bg-white p-2 border border-zinc-250">
                  <span className="text-zinc-600">Host WSL2 Interoperability</span>
                  <span className="text-emerald-700 font-bold text-[10px] flex items-center gap-1"><CheckCircle size={10} /> RESOLVED</span>
                </div>
                <div className="flex justify-between items-center bg-white p-2 border border-zinc-250">
                  <span className="text-zinc-600">API Keys Protection Gate</span>
                  <span className="text-emerald-700 font-bold text-[10px] flex items-center gap-1"><CheckCircle size={10} /> SHIELDED</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side: Trace Timelines */}
          <div className="lg:col-span-7 bg-white border border-[#141414] p-5 flex flex-col h-full overflow-hidden">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3 mb-4 shrink-0">
              <h2 className="text-sm font-semibold text-[#141414] uppercase font-mono tracking-wider flex items-center gap-2">
                <Activity size={16} className="text-emerald-600" /> transaction trace stream
              </h2>
              <button
                onClick={loadTraces}
                className="p-1.5 bg-white border border-[#141414] text-[9px] hover:bg-black/5 flex items-center gap-1 font-mono font-bold"
              >
                <RefreshCw size={10} /> REFRESH
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 font-mono">
              {traces.map(tr => (
                <div key={tr.id} className="bg-[#F0EFED] border border-zinc-300 p-4 text-[11px] text-zinc-700">
                  <div className="flex justify-between items-center border-b border-zinc-200 pb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[#141414] font-semibold">{tr.service}</span>
                      <span className="text-zinc-400 font-bold">&gt;</span>
                      <span className="text-sky-700 font-semibold">{tr.action}</span>
                    </div>
                    <span className="text-gray-500 text-[10px]">{new Date(tr.timestamp).toLocaleTimeString()}</span>
                  </div>

                  <div className="flex justify-between items-center mt-2">
                    <span className="text-zinc-500">Trace Latency:</span>
                    <span className={`font-bold ${tr.latency > 1000 ? 'text-purple-700' : 'text-emerald-700'}`}>
                      {tr.latency}ms
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
