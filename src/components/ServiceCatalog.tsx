import { useState } from 'react';
import { Server, Play, Square, Settings, Shield, HardDrive, Terminal, RefreshCw, Key } from 'lucide-react';
import { ContainerService } from '../types';

interface ServiceCatalogProps {
  services: ContainerService[];
  onToggleService: (id: string) => void;
}

export default function ServiceCatalog({ services, onToggleService }: ServiceCatalogProps) {
  const [selectedService, setSelectedService] = useState<ContainerService | null>(services[0]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Container Stack Registry</h1>
          <p className="text-gray-400 text-sm mt-1">
            Centrally audit Docker volume directories, bind guest ports, and configure virtual micro-services.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
        {/* Left Side: Container list */}
        <div className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-lg p-3 space-y-2 overflow-y-auto h-full">
          <span className="text-[9px] uppercase font-mono text-gray-500 block mb-2 px-2 font-bold">Active Container Microservices</span>
          {services.map(svc => (
            <button
              key={svc.id}
              onClick={() => setSelectedService(svc)}
              className={`w-full text-left p-3 rounded-lg border transition flex flex-col gap-2 ${
                selectedService?.id === svc.id
                  ? 'bg-zinc-950 border-emerald-500/30 text-white'
                  : 'bg-transparent border-transparent text-gray-400 hover:bg-zinc-850 hover:text-white'
              }`}
            >
              <div className="flex items-start justify-between w-full">
                <div>
                  <span className="text-xs font-semibold text-white block truncate max-w-[140px]">{svc.name}</span>
                  <span className="text-[9px] text-gray-500 font-mono mt-0.5 block truncate max-w-[160px]">{svc.image}</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono border ${
                  svc.status === 'running'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                    : 'bg-zinc-800 border-zinc-700 text-gray-500'
                }`}>
                  {svc.status.toUpperCase()}
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Right Side: Service specs, healthcheck and ports details */}
        <div className="lg:col-span-8 bg-zinc-900 border border-zinc-800 rounded-lg p-6 overflow-y-auto h-full space-y-6">
          {selectedService ? (
            <>
              {/* Header inside pane */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800 pb-4 gap-4">
                <div>
                  <h2 className="text-white text-base font-bold">{selectedService.name}</h2>
                  <code className="text-gray-500 text-[10px] font-mono block mt-0.5">CONTAINER NODE ID: {selectedService.id}</code>
                </div>

                <button
                  onClick={() => onToggleService(selectedService.id)}
                  className={`px-4 py-2 text-white font-semibold font-mono text-xs rounded transition flex items-center gap-1.5 self-start ${
                    selectedService.status === 'running'
                      ? 'bg-red-950/40 hover:bg-red-900 text-red-400 border border-red-900/40'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {selectedService.status === 'running' ? (
                    <>
                      <Square size={12} /> HALT CONTAINER
                    </>
                  ) : (
                    <>
                      <Play size={12} /> BOOT CONTAINER
                    </>
                  )}
                </button>
              </div>

              {/* Sub-grid: Specs & Volumes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Ports & Networking */}
                <div className="bg-zinc-950 p-4 border border-zinc-850 rounded-lg space-y-3 font-mono">
                  <h3 className="text-xs uppercase text-gray-400 font-bold flex items-center gap-1.5">
                    <Settings size={14} className="text-sky-400" /> Inbound Ports & Host Mapping
                  </h3>
                  <div className="text-[11px] text-gray-400 space-y-1">
                    <span className="text-gray-600 font-semibold block">Inbound TCP Mappings:</span>
                    <span className="text-white font-medium block">
                      {selectedService.ports.join(', ') || 'Isolated (No public host ports)'}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-400 space-y-1">
                    <span className="text-gray-600 font-semibold block">Internal Gateway CIDR:</span>
                    <span className="text-gray-400 font-semibold block">172.18.0.x/24 (br-agent)</span>
                  </div>
                </div>

                {/* Mounted Volumes */}
                <div className="bg-zinc-950 p-4 border border-zinc-850 rounded-lg space-y-3 font-mono">
                  <h3 className="text-xs uppercase text-gray-400 font-bold flex items-center gap-1.5">
                    <HardDrive size={14} className="text-purple-400" /> Docker Volume Mountpoint
                  </h3>
                  <div className="text-[11px] text-gray-400 space-y-1">
                    <span className="text-gray-600 font-semibold block">Persistent Storage Maps:</span>
                    <span className="text-white font-medium block">
                      {selectedService.volumes.join(', ') || 'Transient Layer (Cleared on halt)'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Connected Environment Variables */}
              <div className="space-y-3 font-mono bg-zinc-950 p-4 border border-zinc-850 rounded-lg">
                <span className="text-xs uppercase text-gray-400 font-bold block flex items-center gap-1.5">
                  <Key size={14} className="text-emerald-400" /> Guest Environment configurations (.env)
                </span>

                <div className="text-[11px] text-gray-400 divide-y divide-zinc-900">
                  {selectedService.env.map((variable, vIdx) => {
                    // env entries are usually "KEY=value" strings, but seed/imported data can
                    // carry objects — a non-string here used to white-screen the whole app
                    const raw = typeof variable === 'string'
                      ? variable
                      : `${(variable as any)?.key ?? ''}=${(variable as any)?.value ?? JSON.stringify(variable)}`;
                    const [key = '', ...rest] = raw.split('=');
                    const value = rest.join('=');
                    const isMasked = key.includes('KEY') || key.includes('SECRET') || key.includes('TOKEN');
                    return (
                      <div key={vIdx} className="py-2.5 flex justify-between gap-4">
                        <span className="text-gray-500 font-bold shrink-0">{key}</span>
                        <span className={`truncate text-right max-w-[280px] font-mono ${isMasked ? 'text-amber-500/70 font-semibold select-none' : 'text-zinc-300'}`}>
                          {isMasked ? '●●●●●●●●● [KEYS MASKED]' : value}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Healthchecks */}
              <div className="bg-zinc-950/40 border border-zinc-850 rounded-lg p-4 font-mono text-[11px] text-gray-400 space-y-1.5">
                <span className="text-[10px] text-gray-500 font-bold uppercase">Guest Healthcheck Daemon</span>
                <p className="text-gray-400">
                  Runs curl check: <code className="text-sky-400">wget --no-verbose --tries=1 --spider http://localhost/health</code> every 30s. Exit code 0 determines container liveness.
                </p>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center p-8 text-center h-full">
              <Server size={48} className="text-zinc-700" />
              <h2 className="text-white text-sm font-semibold uppercase font-mono tracking-wider mt-4">Select Microservice</h2>
              <p className="text-gray-500 text-xs mt-1">Select an active server container from the left catalog panel.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
